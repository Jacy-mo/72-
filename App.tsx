import React, { useState, useRef } from 'react';
import { Upload, Image as ImageIcon, Wand2, RefreshCw, Download, ArrowRight, Sparkles, X, Plus, Maximize2, Palette, Layers } from 'lucide-react';
import Button from './components/Button';
import AnalysisView from './components/AnalysisView';
import { AppState, ProductAnalysis, GeneratedImage } from './types';
import { analyzeProductImage, generateMarketingImage } from './services/genai';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  // We now store up to 3 images. Index 0 is the "Main" image.
  const [productImages, setProductImages] = useState<string[]>([]);
  const [userInstruction, setUserInstruction] = useState<string>("");
  
  // New state for Reference Style Image
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const referenceInputRef = useRef<HTMLInputElement>(null);
  
  const [analysis, setAnalysis] = useState<ProductAnalysis | null>(null);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [selectedImage, setSelectedImage] = useState<GeneratedImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Ref for the hidden file input (Product images)
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Helper to trigger file select
  const triggerFileSelect = () => {
    if (productImages.length >= 3) return;
    fileInputRef.current?.click();
  };

  // Handle Product File Upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          const newImage = event.target.result as string;
          setProductImages(prev => [...prev, newImage]);
          
          // Reset downstream state if we are adding images in IDLE
          if (appState === AppState.IDLE) {
            setAnalysis(null);
            setGeneratedImages([]);
            setError(null);
          }
        }
      };
      reader.readAsDataURL(file);
    }
    // Reset input so same file can be selected again if needed
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeImage = (indexToRemove: number) => {
    setProductImages(prev => prev.filter((_, idx) => idx !== indexToRemove));
    setAppState(AppState.IDLE);
    setAnalysis(null);
  };

  // Handle Reference Image Upload
  const handleReferenceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setReferenceImage(event.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
    // Reset input
    if (referenceInputRef.current) referenceInputRef.current.value = '';
  };

  const removeReferenceImage = () => {
    setReferenceImage(null);
  };

  // Step 1: Analyze Images
  const handleAnalyze = async () => {
    if (productImages.length === 0) return;
    
    setAppState(AppState.ANALYZING);
    setError(null);
    
    try {
      // Pass all images to analysis for better context
      const result = await analyzeProductImage(productImages);
      setAnalysis(result);
      setAppState(AppState.REVIEW);
    } catch (err) {
      console.error(err);
      setError("Failed to analyze images. Please try again.");
      setAppState(AppState.IDLE);
    }
  };

  // Step 2: Generate Images
  const handleGenerate = async () => {
    if (productImages.length === 0 || !analysis) return;

    setAppState(AppState.GENERATING);
    setGeneratedImages([]); 
    setError(null);

    try {
      // We use the first image (Main) as the visual anchor for generation,
      // but the analysis (description) was derived from ALL images.
      const mainImage = productImages[0];

      let successCount = 0;
      
      for (const scenario of analysis.suggestedScenarios) {
        try {
          const url = await generateMarketingImage(
            mainImage, 
            analysis.visualDescription, 
            scenario,
            userInstruction,
            referenceImage
          );
          
          const newImage: GeneratedImage = {
            id: Math.random().toString(36).substr(2, 9),
            url,
            scenarioName: scenario.name
          };

          // Progressive update: User sees image appear immediately
          setGeneratedImages(prev => [...prev, newImage]);
          successCount++;
        } catch (e) {
          console.error(`Failed to generate for scenario ${scenario.name}`, e);
          // Continue to next scenario
        }
      }

      if (successCount === 0) {
        setError("Failed to generate any images. Please check your API limits or try again.");
        setAppState(AppState.REVIEW);
      } else {
        setAppState(AppState.COMPLETE);
      }

    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred during generation.");
      setAppState(AppState.REVIEW);
    }
  };

  const handleDownload = (url: string, filename: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadAll = () => {
    if (generatedImages.length === 0) return;
    
    generatedImages.forEach((img, index) => {
      // Stagger downloads to prevent browser blocking
      setTimeout(() => {
        const safeName = img.scenarioName.replace(/[^a-z0-9]/gi, '-').toLowerCase();
        handleDownload(img.url, `temu-style-${safeName}-${index + 1}.png`);
      }, index * 800);
    });
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-50 selection:bg-indigo-500/30">
      {/* Header */}
      <header className="border-b border-slate-800 bg-[#0f172a]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Sparkles className="text-white" size={18} />
            </div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
              E-Com AI Studio
            </h1>
          </div>
          <div className="text-xs font-medium px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            Temu High-Conversion Mode
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Panel: Inputs & Configuration */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Step 1: Product Images */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">1. Product Source</h2>
                <span className="text-xs text-slate-500">{productImages.length}/3 Images</span>
              </div>
              
              <div className="grid grid-cols-3 gap-2">
                {productImages.map((img, idx) => (
                  <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-slate-700 group bg-slate-900">
                    <img src={img} alt={`Product ${idx + 1}`} className="w-full h-full object-cover" />
                    <button 
                      onClick={() => removeImage(idx)}
                      className="absolute top-1 right-1 p-1 bg-black/60 hover:bg-red-500/80 rounded-full text-white opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <X size={12} />
                    </button>
                    {idx === 0 && (
                      <div className="absolute bottom-0 left-0 right-0 bg-indigo-600/80 text-[10px] text-center text-white py-0.5 font-medium">
                        Main
                      </div>
                    )}
                  </div>
                ))}

                {productImages.length < 3 && (
                  <button 
                    onClick={triggerFileSelect}
                    className="aspect-square rounded-lg border-2 border-dashed border-slate-700 hover:border-indigo-500 hover:bg-slate-800/50 transition-all flex flex-col items-center justify-center gap-2 text-slate-500 hover:text-indigo-400"
                  >
                    <Plus size={24} />
                    <span className="text-xs font-medium">Add Image</span>
                  </button>
                )}
              </div>
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*" 
                onChange={handleFileChange} 
              />
              <p className="text-xs text-slate-500">
                Upload clear photos. The first image will be used as the main subject for generation.
              </p>
            </div>

            {/* Step 1.5: Reference Image (Optional) */}
            <div className="space-y-3 pt-4 border-t border-slate-800">
               <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <Palette size={14} /> Style Reference
                </h2>
                <span className="text-xs text-slate-500">Optional</span>
              </div>

              {!referenceImage ? (
                <div 
                  onClick={() => referenceInputRef.current?.click()}
                  className="w-full h-24 rounded-lg border-2 border-dashed border-slate-700 hover:border-teal-500 hover:bg-slate-800/50 transition-all flex items-center justify-center gap-3 cursor-pointer group"
                >
                  <div className="p-2 rounded-full bg-slate-800 group-hover:bg-teal-900/30 text-slate-400 group-hover:text-teal-400 transition-colors">
                    <ImageIcon size={20} />
                  </div>
                  <div className="text-left">
                     <p className="text-sm font-medium text-slate-300 group-hover:text-teal-300">Upload Reference</p>
                     <p className="text-xs text-slate-500">Match a specific visual style</p>
                  </div>
                </div>
              ) : (
                <div className="relative w-full h-48 rounded-lg overflow-hidden border border-teal-500/30 group">
                  <img src={referenceImage} alt="Style Ref" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button 
                      onClick={removeReferenceImage}
                      className="px-3 py-1.5 bg-red-500/80 hover:bg-red-500 text-white rounded text-xs font-medium flex items-center gap-1"
                    >
                      <X size={12} /> Remove
                    </button>
                  </div>
                  <div className="absolute bottom-2 right-2 px-2 py-1 bg-teal-600/90 text-white text-[10px] font-bold rounded uppercase tracking-wider shadow-sm">
                    Style Active
                  </div>
                </div>
              )}
              <input 
                type="file" 
                ref={referenceInputRef} 
                className="hidden" 
                accept="image/*" 
                onChange={handleReferenceChange} 
              />
            </div>

            {/* Action Area */}
            {productImages.length > 0 && (
              <div className="pt-4 border-t border-slate-800 sticky bottom-6 bg-[#0f172a] py-4 z-10">
                {appState === AppState.IDLE || appState === AppState.ANALYZING ? (
                  <Button 
                    onClick={handleAnalyze} 
                    isLoading={appState === AppState.ANALYZING}
                    className="w-full h-12 text-lg"
                  >
                    <Wand2 size={20} />
                    Analyze Product
                  </Button>
                ) : (
                  <div className="space-y-3">
                     <div className="space-y-2">
                        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Custom Instructions</label>
                        <textarea 
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-sm text-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none h-20 placeholder:text-slate-600"
                          placeholder="e.g. Make it look like a summer morning, add fresh fruits nearby..."
                          value={userInstruction}
                          onChange={(e) => setUserInstruction(e.target.value)}
                        />
                     </div>
                    <Button 
                      onClick={handleGenerate} 
                      isLoading={appState === AppState.GENERATING}
                      variant="secondary"
                      className="w-full h-12 text-lg"
                    >
                      {appState === AppState.GENERATING ? 'Crafting Visuals...' : 'Generate Studio Photos'}
                      {appState !== AppState.GENERATING && <ArrowRight size={20} />}
                    </Button>
                    <Button 
                      onClick={() => setAppState(AppState.IDLE)} 
                      variant="ghost"
                      className="w-full text-sm"
                    >
                      Start Over
                    </Button>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-200 text-sm">
                {error}
              </div>
            )}
          </div>

          {/* Right Panel: Results */}
          <div className="lg:col-span-8 space-y-8">
            {/* Analysis State */}
            {analysis && (
              <AnalysisView analysis={analysis} />
            )}

            {/* Empty State */}
            {!analysis && (
              <div className="h-[400px] border-2 border-dashed border-slate-800 rounded-xl flex flex-col items-center justify-center text-slate-600 gap-4">
                <Layers size={48} className="opacity-20" />
                <div className="text-center max-w-sm px-6">
                  <p className="text-lg font-medium text-slate-500 mb-1">AI Studio Ready</p>
                  <p className="text-sm">Upload your product images to start the analysis and generation process.</p>
                </div>
              </div>
            )}

            {/* Generated Images Grid */}
            {(appState === AppState.GENERATING || generatedImages.length > 0) && (
              <div className="space-y-4 animate-in fade-in duration-500">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                    <ImageIcon size={20} className="text-teal-400" />
                    Generated Assets
                    <span className="text-sm font-normal text-slate-500 ml-2">
                      ({generatedImages.length}/{analysis?.suggestedScenarios.length || 5})
                    </span>
                  </h3>
                  
                  {generatedImages.length > 0 && (
                    <Button 
                      variant="outline" 
                      onClick={handleDownloadAll}
                      className="text-xs h-8"
                      title="Download all images"
                    >
                      <Download size={14} />
                      Download All
                    </Button>
                  )}
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {generatedImages.map((img) => (
                    <div key={img.id} className="group relative bg-slate-800 rounded-xl overflow-hidden shadow-2xl shadow-black/50 border border-slate-700/50">
                      <div className="aspect-square w-full relative overflow-hidden bg-slate-900">
                        <img 
                          src={img.url} 
                          alt={img.scenarioName} 
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" 
                        />
                        {/* Overlay Actions */}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-[2px]">
                          <button 
                            onClick={() => setSelectedImage(img)}
                            className="p-3 bg-white/10 hover:bg-white/20 text-white rounded-full backdrop-blur-md transition-all transform hover:scale-110"
                            title="View Fullscreen"
                          >
                            <Maximize2 size={20} />
                          </button>
                          <button 
                            onClick={() => handleDownload(img.url, `temu-style-${img.scenarioName.replace(/\s+/g, '-').toLowerCase()}.png`)}
                            className="p-3 bg-indigo-600/90 hover:bg-indigo-600 text-white rounded-full backdrop-blur-md transition-all transform hover:scale-110 shadow-lg shadow-indigo-900/50"
                            title="Download"
                          >
                            <Download size={20} />
                          </button>
                        </div>
                      </div>
                      <div className="p-4 bg-slate-800/50 backdrop-blur border-t border-slate-700/50">
                        <p className="text-sm font-medium text-slate-200 truncate">{img.scenarioName}</p>
                        <p className="text-xs text-slate-500 mt-1">Temu High-Conversion Style</p>
                      </div>
                    </div>
                  ))}

                  {/* Loading Skeletons for Pending */}
                  {appState === AppState.GENERATING && analysis && generatedImages.length < analysis.suggestedScenarios.length && (
                    <div className="aspect-square bg-slate-800/50 rounded-xl border border-slate-700/50 flex flex-col items-center justify-center gap-4 animate-pulse">
                      <div className="w-12 h-12 rounded-full border-2 border-indigo-500/30 border-t-indigo-500 animate-spin" />
                      <p className="text-xs text-slate-400 font-medium">Rendering Scenario...</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Lightbox Modal */}
      {selectedImage && (
        <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="relative max-w-5xl w-full max-h-[90vh] flex flex-col">
            <button 
              onClick={() => setSelectedImage(null)}
              className="absolute -top-12 right-0 text-slate-400 hover:text-white transition-colors"
            >
              <X size={24} />
            </button>
            <div className="relative bg-slate-900 rounded-lg overflow-hidden shadow-2xl">
              <img 
                src={selectedImage.url} 
                alt={selectedImage.scenarioName} 
                className="w-full h-full object-contain max-h-[80vh]" 
              />
            </div>
            <div className="mt-4 flex items-center justify-between text-white">
              <h3 className="font-medium text-lg">{selectedImage.scenarioName}</h3>
              <Button 
                onClick={() => handleDownload(selectedImage.url, `temu-style-${selectedImage.scenarioName.replace(/\s+/g, '-').toLowerCase()}.png`)}
                variant="primary"
              >
                <Download size={18} /> Download High-Res
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;