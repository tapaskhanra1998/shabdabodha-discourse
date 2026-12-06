export interface WordConstituent {
  wordId: string;
  surfaceForm?: string;
  constituents: string;
  sanskritMeaning: string;
  englishMeaning: string;
  grammaticalRole?: string;
}

export interface SentenceShabdabodha {
  sentenceId: string;
  sanskritText: string;
  englishTranslation: string;
  sbWords: WordConstituent[];
  sbSentence: string;
  sentenceMeaningEnglish: string;
}

export interface DiscourseTransition {
  fromSentence: string;
  toSentence: string;
  relationNameSanskrit: string;
  relationNameEnglish: string;
  appliedView: 'Nyaya' | 'Vyakarana' | 'Consequent Action';
  coreferenceResolution?: string;
  explanation: string;
}

export interface DiscourseShabdabodhaResult {
  inputText: string;
  modelUsed: string;
  executionMode: 'tuned-vertex' | 'tuned-gemini' | 'gemini-base';
  sentences: SentenceShabdabodha[];
  transitions: DiscourseTransition[];
  sbDiscourse: string;
  discourseHead: string;
  discourseSummaryEnglish: string;
  rawOutput?: string;
}

export interface ModelCapabilities {
  hasTunedModelConfig: boolean;
  tunedModelLabel: string | null;
  hasGeminiApiKey: boolean;
  hasVertexAuth: boolean;
  hasProjectId: boolean;
  defaultBaseModel: string;
}

export interface DiscoursePreset {
  id: string;
  title: string;
  subtitle: string;
  sentences: string;
  notes: string;
}
