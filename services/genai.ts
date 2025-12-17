import { GoogleGenAI, Type } from "@google/genai";
import { ProductAnalysis, Scenario } from "../types";

// Helper to clean base64 string
const cleanBase64 = (data: string) => {
  return data.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");
};

const getMimeType = (data: string) => {
  const match = data.match(/^data:image\/(png|jpeg|jpg|webp);base64,/);
  return match ? `image/${match[1]}` : "image/jpeg";
};

// Retry helper for API calls with exponential backoff
async function retryWithBackoff<T>(
  fn: () => Promise<T>, 
  retries = 3, 
  delay = 2000
): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    if (retries === 0) throw error;
    
    // Check for 429 (Resource Exhausted) or 503 (Service Unavailable)
    // The error structure can vary, so we check multiple paths
    const status = error?.status || error?.response?.status || error?.error?.code;
    const message = error?.message || error?.error?.message || '';
    const statusText = error?.error?.status || '';

    const isRateLimit = 
      status === 429 || 
      status === 'RESOURCE_EXHAUSTED' || 
      statusText === 'RESOURCE_EXHAUSTED' ||
      (typeof message === 'string' && message.includes('429'));
      
    const isServerOverload = status === 503;
    
    if (isRateLimit || isServerOverload) {
      console.warn(`Rate limit hit, retrying in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return retryWithBackoff(fn, retries - 1, delay * 2);
    }
    
    throw error;
  }
}

/**
 * Analyzes the product image(s) to extract features and selling points.
 */
export const analyzeProductImage = async (base64Images: string[]): Promise<ProductAnalysis> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // Refined analysis prompt to prioritize "In-Use" and "Hand-Held" scenarios
  const prompt = `
    You are a Strategic E-commerce Director for a high-volume marketplace (like Temu/Amazon).
    Analyze the uploaded product images to create a conversion-focused "Digital Twin" specification.
    
    1. Identify the product category explicitly.
    2. Write a VISUAL LOCK DESCRIPTION:
       - Focus strictly on physical attributes: exact shape, primary colors, material texture.
    3. List 5 key selling points.
    4. Suggest 5 High-Conversion Photography Scenarios.
       - CRITICAL: Scenarios must involve HUMAN INTERACTION or REALISTIC USAGE.
       - Avoid boring "sitting on a table" ideas.
       - Examples: "Held in a hand to show scale", "Being used in a real kitchen/office/outdoor setting", "Placed next to essential accessories".
       - Aim for a "Lifestyle" feel, not a "Catalog" feel.
  `;

  // Create image parts for all uploaded images
  const imageParts = base64Images.map(img => ({
    inlineData: {
      mimeType: getMimeType(img),
      data: cleanBase64(img),
    },
  }));

  return retryWithBackoff(async () => {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          ...imageParts,
          { text: prompt },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            productName: { type: Type.STRING },
            visualDescription: { type: Type.STRING, description: "A technical, clinical description of the product's physical appearance." },
            sellingPoints: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING } 
            },
            suggestedScenarios: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  mood: { type: Type.STRING }
                },
                required: ["name", "description", "mood"]
              }
            }
          },
          required: ["productName", "visualDescription", "sellingPoints", "suggestedScenarios"]
        }
      }
    });

    if (!response.text) {
      throw new Error("Failed to analyze image");
    }

    return JSON.parse(response.text) as ProductAnalysis;
  });
};

/**
 * Generates a new marketing image based on the original product and a scenario.
 */
export const generateMarketingImage = async (
  originalBase64: string,
  visualDescription: string,
  scenario: Scenario,
  userInstruction?: string,
  referenceStyleImage?: string | null
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  // Prepare the Product Image Part
  const productPart = {
    inlineData: {
      mimeType: getMimeType(originalBase64),
      data: cleanBase64(originalBase64),
    },
  };

  const parts: any[] = [productPart];
  
  // NEW: Temu/High-Value Aesthetic Rules
  const STYLE_GUIDELINES = `
    *** HIGH-VALUATION E-COMMERCE STYLE GUIDE ***
    1. COMPOSITION: The product must occupy 40-60% of the frame. It should be the clear hero.
    2. ANGLE & DEPTH: Create a dynamic 45-degree front-side perspective feel. Use Depth of Field (blurred background) to emphasize the product.
    3. INTERACTION (CRITICAL): Include a HUMAN HAND interacting with or holding the product to show real use and scale. The hand should look natural and premium.
    4. CONTEXT: Realistic usage environment. NO white backgrounds. NO floating products.
    5. LAYERING: Include visible accessories or secondary components in the background to add richness.
    6. LIGHTING: Clean, high-detail commercial lighting. Realistic textures.
  `;

  const FIDELITY_RULES = `
    PRODUCT PRESERVATION RULES:
    1. The core design/logo/interface of the product from Image 1 must remain identifiable.
    2. However, you MUST integrate it into the scene naturally. 
    3. If the user asks for a hand holding it, you may overlay fingers naturally over the product edges, but do not morph the product itself into something else.
  `;

  let prompt = "";

  if (referenceStyleImage) {
    parts.push({
      inlineData: {
        mimeType: getMimeType(referenceStyleImage),
        data: cleanBase64(referenceStyleImage),
      },
    });

    prompt = `
      ROLE: Premium Lifestyle Product Photographer.
      TASK: Composite Product (Image 1) into a High-Value Scene inspired by Style (Image 2).
      
      ${STYLE_GUIDELINES}

      SCENE SPECS:
      - Context: ${scenario.description}
      - Mood: ${scenario.mood}
      ${userInstruction ? `- User Note: ${userInstruction}` : ''}

      EXECUTION:
      1. Analyze Image 2 for lighting/style.
      2. Place Product (Image 1) into that world, following the Composition and Interaction rules (40-60% size, Hand interaction).
      
      ${FIDELITY_RULES}
    `;
  } else {
    prompt = `
      ROLE: Premium Lifestyle Product Photographer.
      TASK: Create a "Best-Seller" Listing Image for Product (Image 1).
      
      ${STYLE_GUIDELINES}

      SCENE SPECS:
      - Scenario: ${scenario.description}
      - Mood: ${scenario.mood}
      ${userInstruction ? `- User Note: ${userInstruction}` : ''}

      EXECUTION:
      1. Generate a photorealistic environment based on the 'Scenario'.
      2. Insert the Product (Image 1) naturally.
      3. CRITICAL: Add a human hand holding or using the product if appropriate for the category.
      4. Ensure rich detail and layered composition.
      
      ${FIDELITY_RULES}
    `;
  }

  parts.push({ text: prompt });

  return retryWithBackoff(async () => {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio: "1:1"
        }
      }
    });

    // Extract the image from the response
    for (const candidate of response.candidates || []) {
      for (const part of candidate.content.parts) {
        if (part.inlineData && part.inlineData.data) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    }
    
    const textPart = response.candidates?.[0]?.content?.parts?.find(p => p.text)?.text;
    if (textPart) {
      throw new Error(`Model returned text instead of image: ${textPart.substring(0, 100)}...`);
    }

    throw new Error("No image generated.");
  });
};