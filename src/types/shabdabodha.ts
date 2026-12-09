export type NotationStyle = 'hierarchical' | 'compact';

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
  sentenceHead?: string;
  morphologicalAnalysis?: string;
  karakaMapping?: string;
  dependencyStructure?: string;
  sbWords: WordConstituent[];
  sbSentence: string;
  sentenceMeaningEnglish: string;
  explanation?: string;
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

export interface CorrectionMetadata {
  isEdited: boolean;
  correctedBy: string;
  correctedAt?: string;
  correctionNotes?: string;
}

export interface DiscourseShabdabodhaResult {
  id?: string;
  inputText: string;
  modelUsed: string;
  executionMode: 'tuned-vertex' | 'tuned-gemini' | 'gemini-base';
  notationStyle?: NotationStyle;
  sentences: SentenceShabdabodha[];
  transitions: DiscourseTransition[];
  sbDiscourse: string;
  discourseHead: string;
  superDiscourseHead?: string;
  discourseSummaryEnglish: string;
  discourseExplanation?: string;
  tunedStageOutput?: string;
  rawOutput?: string;
  correction?: CorrectionMetadata;
}

export interface StagedCorpusRecord {
  recordId: string;
  createdAt: string;
  developedBy: string;
  guidance?: string;
  sourceDatasetNote?: string;
  data: DiscourseShabdabodhaResult;
}

export interface ReferenceWordMapping {
  word: string;
  mapping: string;
  detail?: string;
}

export interface ReferenceDatasetEntry {
  id: string;
  categoryNumber: number;
  categoryLabel: string;
  sanskritSentence: string;
  englishTranslation: string;
  parsingText: string;
  wordMappings: ReferenceWordMapping[];
  sentenceMapping: string;
  explanationText: string;
  rawText: string;
}

export interface ReferenceDatasetResponse {
  totalCount: number;
  categories: Array<{ number: number; label: string; count: number }>;
  entries: ReferenceDatasetEntry[];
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

export interface GitHubUser {
  login: string;
  name: string | null;
  avatarUrl: string;
}

export interface GitHubAuthStatus {
  connected: boolean;
  oauthConfigured: boolean;
  user?: GitHubUser;
}

export interface GitHubRepoInfo {
  fullName: string;
  owner: string;
  name: string;
  defaultBranch: string;
  private: boolean;
}

export interface GitHubSaveResponse {
  commitUrl: string;
  htmlUrl: string;
  filePath: string;
  recordsCount: number;
  branch: string;
  repo: string;
}
