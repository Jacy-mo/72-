export interface ProductAnalysis {
  productName: string;
  visualDescription: string;
  sellingPoints: string[];
  suggestedScenarios: Scenario[];
}

export interface Scenario {
  name: string;
  description: string;
  mood: string;
}

export interface GeneratedImage {
  id: string;
  url: string;
  scenarioName: string;
}

export enum AppState {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  REVIEW = 'REVIEW',
  GENERATING = 'GENERATING',
  COMPLETE = 'COMPLETE',
}