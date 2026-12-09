import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  DISCOURSE_PRESETS,
  FEW_SHOT_REFERENCE_EXAMPLE,
  SYSTEM_EXPERT_PROMPT,
} from './data/promptDataset';
import type {
  DiscourseShabdabodhaResult,
  DiscourseTransition,
  ModelCapabilities,
  NotationStyle,
  SentenceShabdabodha,
  StagedCorpusRecord,
} from './types/shabdabodha';
import { BracketTreeViewer } from './components/BracketTreeViewer';
import { DiscourseFlowDiagram } from './components/DiscourseFlowDiagram';
import { SentenceCard } from './components/SentenceCard';
import { ReferenceCorpusBrowser } from './components/ReferenceCorpusBrowser';
import { GitHubIcon, GitHubSaveModal } from './components/GitHubSaveModal';

type ActiveSection = 'analyzer' | 'corpus' | 'dataset' | 'methodology';
type PreferredView = 'auto' | 'Nyaya' | 'Vyakarana';
type ModelMode = 'auto' | 'tuned' | 'base';

const STAGED_STORAGE_KEY = 'shabdabodha_staged_corpus_v1';

function loadInitialStagedRecords(): StagedCorpusRecord[] {
  try {
    const raw = window.localStorage.getItem(STAGED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StagedCorpusRecord[]) : [];
  } catch {
    return [];
  }
}

export function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('analyzer');
  const [sanskritInput, setSanskritInput] = useState<string>(
    DISCOURSE_PRESETS[0].sentences
  );
  const [systemPrompt, setSystemPrompt] = useState<string>(SYSTEM_EXPERT_PROMPT);
  const [fewShotExample, setFewShotExample] = useState<string>(
    FEW_SHOT_REFERENCE_EXAMPLE
  );
  const [preferredView, setPreferredView] = useState<PreferredView>('auto');
  const [modelMode, setModelMode] = useState<ModelMode>('auto');
  const [notationStyle, setNotationStyle] = useState<NotationStyle>('hierarchical');
  const [capabilities, setCapabilities] = useState<ModelCapabilities | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiscourseShabdabodhaResult | null>(null);
  const [originalResult, setOriginalResult] =
    useState<DiscourseShabdabodhaResult | null>(null);
  const [showRawOutput, setShowRawOutput] = useState(false);

  // Correction & GitHub save state
  const [globalEditMode, setGlobalEditMode] = useState(false);
  const [editDiscourseSection, setEditDiscourseSection] = useState(false);
  const [annotatorName, setAnnotatorName] = useState('Tapas Khanra');
  const [correctionNotes, setCorrectionNotes] = useState('');
  const [stagedRecords, setStagedRecords] = useState<StagedCorpusRecord[]>(
    loadInitialStagedRecords
  );
  const [stageFeedback, setStageFeedback] = useState<string | null>(null);
  const [isGitHubModalOpen, setIsGitHubModalOpen] = useState(false);
  const [showHowToUse, setShowHowToUse] = useState(true);
  const [tunedOutputOverride, setTunedOutputOverride] = useState('');
  const [showTunedInput, setShowTunedInput] = useState(false);
  const [showTunedStage, setShowTunedStage] = useState(false);
  const [editStage1, setEditStage1] = useState(false);
  const [editRawOutput, setEditRawOutput] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STAGED_STORAGE_KEY, JSON.stringify(stagedRecords));
    } catch {
      // Ignore storage quota issues
    }
  }, [stagedRecords]);

  useEffect(() => {
    let mounted = true;
    fetch('/api/model-capabilities')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ModelCapabilities | null) => {
        if (mounted && data) {
          setCapabilities(data);
        }
      })
      .catch(() => {
        // Capabilities remain null until first request
      });
    return () => {
      mounted = false;
    };
  }, []);

  const sentenceCount = useMemo(() => {
    return sanskritInput
      .split(/\n|(?<=।)/)
      .map((s) => s.trim())
      .filter(Boolean).length;
  }, [sanskritInput]);

  const markEdited = (
    updated: DiscourseShabdabodhaResult
  ): DiscourseShabdabodhaResult => ({
    ...updated,
    correction: {
      isEdited: true,
      correctedBy: annotatorName.trim() || 'Tapas Khanra',
      correctedAt: new Date().toISOString(),
      correctionNotes: correctionNotes.trim() || undefined,
    },
  });

  const updateResult = (updater: (prev: DiscourseShabdabodhaResult) => DiscourseShabdabodhaResult) => {
    setResult((prev) => {
      if (!prev) return prev;
      return markEdited(updater(prev));
    });
    setStageFeedback(null);
  };

  const handleAnalyze = async () => {
    if (!sanskritInput.trim()) {
      setError('Enter two or more Sanskrit sentences to generate discourse Śābdabodha.');
      return;
    }

    setActiveSection('analyzer');
    setIsLoading(true);
    setError(null);
    setShowRawOutput(false);
    setShowTunedStage(false);
    setGlobalEditMode(false);
    setEditDiscourseSection(false);
    setStageFeedback(null);

    try {
      const response = await fetch('/api/shabdabodha/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sanskritInput,
          systemPrompt,
          fewShotExample,
          tunedOutputOverride: tunedOutputOverride.trim() || undefined,
          preferredView,
          modelMode,
          notationStyle,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(
          payload?.error || `Request failed with status ${response.status}`
        );
      }

      const generated: DiscourseShabdabodhaResult = {
        ...(payload as DiscourseShabdabodhaResult),
        id: `rec-${Date.now()}`,
        correction: {
          isEdited: false,
          correctedBy: annotatorName.trim() || 'Tapas Khanra',
        },
      };

      setResult(generated);
      setOriginalResult(structuredClone(generated));
      setCorrectionNotes('');
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to generate discourse Śābdabodha.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetCorrections = () => {
    if (!originalResult) return;
    setResult(structuredClone(originalResult));
    setCorrectionNotes('');
    setGlobalEditMode(false);
    setEditDiscourseSection(false);
    setStageFeedback(null);
  };

  const buildStagedRecord = (
    item: DiscourseShabdabodhaResult
  ): StagedCorpusRecord => {
    const recordId = item.id || `rec-${Date.now()}`;
    return {
      recordId,
      createdAt: new Date().toISOString(),
      developedBy: 'Tapas Khanra',
      guidance: 'Prof. Malhar Kulkarni',
      sourceDatasetNote:
        'Extended from the Shabdabodha sentence reference corpus to hierarchical Mahavakya discourse cognition',
      data: {
        ...item,
        id: recordId,
        correction: {
          isEdited: Boolean(item.correction?.isEdited),
          correctedBy: annotatorName.trim() || 'Tapas Khanra',
          correctedAt:
            item.correction?.correctedAt || new Date().toISOString(),
          correctionNotes: correctionNotes.trim() || item.correction?.correctionNotes,
        },
      },
    };
  };

  const handleStageCurrentRecord = () => {
    if (!result) return;
    const record = buildStagedRecord(result);
    setStagedRecords((prev) => {
      const idx = prev.findIndex((r) => r.recordId === record.recordId);
      if (idx >= 0) {
        return prev.map((r, i) => (i === idx ? record : r));
      }
      return [record, ...prev];
    });
    setStageFeedback('Staged for GitHub corpus commit.');
  };

  const triggerFileDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportMarkdown = () => {
    if (!result) return;
    const lines: string[] = [
      '# Shabdabodha Discourse Analysis',
      '',
      'Developed by Tapas Khanra · Guidance: Prof. Malhar Kulkarni',
      `Model: ${result.modelUsed}`,
      `Notation Style: ${result.notationStyle || notationStyle}`,
      result.correction?.isEdited
        ? `Corrected By: ${result.correction.correctedBy} (${result.correction.correctedAt || ''})`
        : 'Status: Generated',
      correctionNotes.trim() || result.correction?.correctionNotes
        ? `Correction Notes: ${correctionNotes.trim() || result.correction?.correctionNotes}`
        : '',
      '',
      '## Input Discourse',
      result.inputText,
      '',
    ].filter((l, i, arr) => !(l === '' && arr[i - 1] === ''));

    if (result.tunedStageOutput) {
      lines.push(
        '## Stage 1: Fine-Tuned Model Baseline Output',
        result.tunedStageOutput,
        ''
      );
    }

    lines.push('## Section I: Sentence Level (Vākya {} · मुख्य-विशेष्यता)');

    for (const s of result.sentences) {
      lines.push(`### ${s.sentenceId}: ${s.sanskritText}`);
      if (s.englishTranslation) lines.push(`Translation: ${s.englishTranslation}`);
      if (s.sentenceHead) lines.push(`Sentence Head (मुख्य-विशेष्यता): ${s.sentenceHead}`);
      if (s.morphologicalAnalysis) {
        lines.push('', 'Morphological Analysis:', s.morphologicalAnalysis);
      }
      if (s.karakaMapping) {
        lines.push('', 'Kāraka Mapping:', s.karakaMapping);
      }
      if (s.dependencyStructure) {
        lines.push('', 'Dependency Structure:', s.dependencyStructure);
      }
      lines.push('');
      lines.push('Constituents (Pada () · sb_words):');
      for (const w of s.sbWords) {
        lines.push(
          `- ${w.wordId}: ${w.constituents}${w.grammaticalRole ? ` [${w.grammaticalRole}]` : ''} | ${w.sanskritMeaning} | ${w.englishMeaning}`
        );
      }
      lines.push('');
      lines.push(`sb_sentence (Vākya {}): ${s.sbSentence}`);
      if (s.sentenceMeaningEnglish) {
        lines.push(`Sentence meaning: ${s.sentenceMeaningEnglish}`);
      }
      if (s.explanation) {
        lines.push(`Explanation: ${s.explanation}`);
      }
      lines.push('');
    }

    if (result.transitions.length > 0) {
      lines.push('## Inter-Sentence Discourse Links');
      for (const t of result.transitions) {
        lines.push(
          `- ${t.fromSentence} -> ${t.toSentence}: ${t.relationNameSanskrit} (${t.relationNameEnglish}, ${t.appliedView} view)${t.coreferenceResolution ? ` | Co-ref: ${t.coreferenceResolution}` : ''}`
        );
        if (t.explanation) {
          lines.push(`  ${t.explanation}`);
        }
      }
      lines.push('');
    }

    lines.push('## Section II: Discourse Level (Mahāvākya [] · प्र-मुख्य-विशेष्यता)');
    lines.push(result.sbDiscourse);
    if (result.discourseHead) lines.push(`Semantic Head (प्र-मुख्य-विशेष्यता): ${result.discourseHead}`);
    if (result.superDiscourseHead) {
      lines.push(`Super-Discourse Connector (प्र-प्र-मुख्य-विशेष्यता): ${result.superDiscourseHead}`);
    }
    if (result.discourseSummaryEnglish) {
      lines.push(`English Summary: ${result.discourseSummaryEnglish}`);
    }
    if (result.discourseExplanation) {
      lines.push(`Discourse Explanation: ${result.discourseExplanation}`);
    }

    const suffix = result.correction?.isEdited ? '-corrected' : '';
    triggerFileDownload(
      lines.join('\n'),
      `shabdabodha-discourse${suffix}.md`,
      'text/markdown;charset=utf-8'
    );
  };

  const handleExportJson = () => {
    if (!result) return;
    const record = buildStagedRecord(result);
    const suffix = result.correction?.isEdited ? '-corrected' : '';
    triggerFileDownload(
      JSON.stringify(record, null, 2),
      `shabdabodha-discourse${suffix}.json`,
      'application/json;charset=utf-8'
    );
  };

  const loadPreset = (sentences: string) => {
    setSanskritInput(sentences);
    setError(null);
    setActiveSection('analyzer');
  };

  const handleSentenceChange = (idx: number, updated: SentenceShabdabodha) => {
    updateResult((prev) => ({
      ...prev,
      sentences: prev.sentences.map((s, i) => (i === idx ? updated : s)),
    }));
  };

  const handleAddSentence = () => {
    updateResult((prev) => ({
      ...prev,
      sentences: [
        ...prev.sentences,
        {
          sentenceId: `S${prev.sentences.length + 1}`,
          sanskritText: '',
          englishTranslation: '',
          morphologicalAnalysis: '',
          karakaMapping: '',
          dependencyStructure: '',
          sbWords: [],
          sbSentence: '',
          sentenceMeaningEnglish: '',
          explanation: '',
        },
      ],
    }));
  };

  const handleDeleteSentence = (idx: number) => {
    updateResult((prev) => ({
      ...prev,
      sentences: prev.sentences.filter((_, i) => i !== idx),
    }));
  };

  const handleTransitionsChange = (next: DiscourseTransition[]) => {
    updateResult((prev) => ({
      ...prev,
      transitions: next,
    }));
  };

  const currentStagedCandidate = result ? buildStagedRecord(result) : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#analyzer"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('analyzer');
            }}
            className="font-display text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Shabdabodha Discourse
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => setActiveSection('analyzer')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'analyzer'
                  ? 'text-blue-800 border-b-2 border-blue-800'
                  : 'hover:text-slate-900'
              }`}
            >
              Analyzer
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('corpus')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'corpus'
                  ? 'text-blue-800 border-b-2 border-blue-800'
                  : 'hover:text-slate-900'
              }`}
            >
              Reference Corpus
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('dataset')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'dataset'
                  ? 'text-blue-800 border-b-2 border-blue-800'
                  : 'hover:text-slate-900'
              }`}
            >
              Prompt Dataset
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('methodology')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'methodology'
                  ? 'text-blue-800 border-b-2 border-blue-800'
                  : 'hover:text-slate-900'
              }`}
            >
              Methodology
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-800 rounded-md hover:bg-blue-900 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>Analyze Discourse</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Bar */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium text-slate-600">
        {(
          [
            { id: 'analyzer', label: 'Analyzer' },
            { id: 'corpus', label: 'Reference Corpus' },
            { id: 'dataset', label: 'Prompt Dataset' },
            { id: 'methodology', label: 'Methodology' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSection(tab.id)}
            className={`py-1 whitespace-nowrap shrink-0 ${
              activeSection === tab.id
                ? 'text-blue-800 font-semibold'
                : 'hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-8">
        {activeSection === 'analyzer' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Control & Input Column */}
            <section className="lg:col-span-5 space-y-6">
              <div>
                <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
                  Discourse Verbal Cognition
                </h1>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Synthesize multi-sentence Sanskrit discourse grounded in the
                  Śābdabodha sentence corpus—producing{' '}
                  <span className="font-mono-notation text-xs text-slate-800">
                    sb_words
                  </span>
                  ,{' '}
                  <span className="font-mono-notation text-xs text-slate-800">
                    sb_sentence
                  </span>
                  , and unified{' '}
                  <span className="font-mono-notation text-xs text-slate-800">
                    sb_discourse
                  </span>{' '}
                  with full correction and GitHub commit support.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
                <div>
                  <div className="flex items-baseline justify-between gap-2 mb-2">
                    <label
                      htmlFor="sanskrit-discourse-input"
                      className="text-sm font-medium text-slate-900"
                    >
                      Sanskrit Sentences
                    </label>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {sentenceCount} {sentenceCount === 1 ? 'sentence' : 'sentences'}
                    </span>
                  </div>
                  <textarea
                    id="sanskrit-discourse-input"
                    rows={5}
                    value={sanskritInput}
                    onChange={(e) => setSanskritInput(e.target.value)}
                    placeholder="रामः विद्यालये पठति।&#10;सः अधुना गृहम् आगच्छति।&#10;ततः क्रीडितुं गमिष्यति।"
                    className="w-full px-3.5 py-3 text-base font-sanskrit leading-relaxed text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>Presets:</span>
                    {DISCOURSE_PRESETS.slice(0, 3).map((preset, idx) => (
                      <span key={preset.id} className="inline-flex items-center gap-2">
                        {idx > 0 && <span aria-hidden="true">/</span>}
                        <button
                          type="button"
                          onClick={() => loadPreset(preset.sentences)}
                          className="text-blue-800 hover:underline font-medium whitespace-nowrap"
                        >
                          {preset.title}
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-4">
                  <div>
                    <div className="text-xs font-medium text-slate-700 mb-2">
                      Notation Style
                    </div>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
                      {(
                        [
                          { id: 'hierarchical', label: 'Hierarchical ([ { () } ])' },
                          { id: 'compact', label: 'Compact (_प्रनि_..._वि)' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setNotationStyle(opt.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap truncate ${
                            notationStyle === opt.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-700 mb-2">
                      Śābdabodha View Rule
                    </div>
                    <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
                      {(
                        [
                          { id: 'auto', label: 'Rule-Guided' },
                          { id: 'Nyaya', label: 'Nyāya Head' },
                          { id: 'Vyakarana', label: 'Vyākaraṇa Head' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPreferredView(opt.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap truncate ${
                            preferredView === opt.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between gap-2 mb-2">
                      <span className="text-xs font-medium text-slate-700">
                        Execution Model
                      </span>
                      <span className="text-xs text-slate-500">
                        {capabilities?.hasTunedModelConfig
                          ? capabilities.hasVertexAuth && capabilities.hasProjectId
                            ? `Tuned endpoint: ${capabilities.tunedModelLabel}`
                            : `Endpoint ${capabilities.tunedModelLabel} (needs GCP project + OAuth2 JSON, or paste tuned output)`
                          : 'Using Gemini 4 Hydrogen'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
                      {(
                        [
                          { id: 'auto', label: 'Auto' },
                          { id: 'tuned', label: 'Tuned Vertex' },
                          { id: 'base', label: 'Gemini 4 Hydrogen' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setModelMode(opt.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap truncate ${
                            modelMode === opt.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Optional Stage-1 Fine-Tuned Model Output Override */}
                  <div className="pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowTunedInput((v) => !v)}
                      className="w-full flex items-center justify-between gap-2 text-xs font-medium text-slate-700 hover:text-slate-900"
                    >
                      <span>
                        Fine-Tuned Model Output (Optional Stage 1 Input)
                      </span>
                      {showTunedInput ? (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </button>
                    {showTunedInput && (
                      <div className="mt-2 space-y-1.5">
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          Paste raw sentence-level output from your tuned Gemini/Vertex model to
                          strictly preserve its parses and modify them per the prompt into{' '}
                          <span className="font-mono-notation">sb_discourse</span>.
                        </p>
                        <textarea
                          rows={4}
                          value={tunedOutputOverride}
                          onChange={(e) => setTunedOutputOverride(e.target.value)}
                          placeholder="Paste S1/W1/WM1/Verbal cognition output from your tuned model (leave blank to auto-run Stage 1 -> Stage 2)..."
                          className="w-full px-3 py-2 text-xs font-mono-notation bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleAnalyze}
                    disabled={isLoading}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-800 rounded-md hover:bg-blue-900 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Generating Śābdabodha...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate Śābdabodha</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSanskritInput(DISCOURSE_PRESETS[0].sentences);
                      setResult(null);
                      setOriginalResult(null);
                      setError(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              {/* Staged Corrected Corpus Queue */}
              <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-semibold text-slate-900">
                      Corrected Corpus Queue ({stagedRecords.length})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Stage corrected annotations locally and commit them together to GitHub.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsGitHubModalOpen(true)}
                    disabled={stagedRecords.length === 0 && !result}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
                  >
                    <GitHubIcon className="w-3.5 h-3.5" />
                    <span>Save to GitHub</span>
                  </button>
                </div>

                {stagedRecords.length > 0 && (
                  <ul className="divide-y divide-slate-100 border-t border-slate-200 pt-2 max-h-48 overflow-y-auto">
                    {stagedRecords.map((rec) => (
                      <li
                        key={rec.recordId}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setResult(structuredClone(rec.data));
                            setOriginalResult(structuredClone(rec.data));
                            setSanskritInput(rec.data.inputText);
                            setGlobalEditMode(false);
                          }}
                          className="text-left min-w-0 flex-1 hover:text-blue-800"
                        >
                          <div className="font-sanskrit font-medium text-slate-900 truncate">
                            {rec.data.inputText.split('\n')[0]}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {rec.data.sentences.length} sentences ·{' '}
                            {rec.data.correction?.isEdited ? 'Corrected' : 'Generated'}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setStagedRecords((prev) =>
                              prev.filter((r) => r.recordId !== rec.recordId)
                            )
                          }
                          title="Remove from queue"
                          className="p-1 text-slate-400 hover:text-red-700 rounded shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Concise Usage Guideline */}
              <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowHowToUse((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-xs font-semibold text-slate-900">
                    How to Use (Quick Guide)
                  </span>
                  {showHowToUse ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>
                {showHowToUse && (
                  <ol className="space-y-2 text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
                    <li>
                      <strong className="text-slate-800">1. Input Discourse:</strong>{' '}
                      Enter two or more Sanskrit sentences, pick a preset, or combine entries from{' '}
                      <button
                        type="button"
                        onClick={() => setActiveSection('corpus')}
                        className="text-blue-800 hover:underline font-medium"
                      >
                        Reference Corpus
                      </button>
                      .
                    </li>
                    <li>
                      <strong className="text-slate-800">2. Configure &amp; Generate:</strong>{' '}
                      Select Notation (<span className="font-mono-notation">[ &#123; () &#125; ]</span>{' '}
                      or compact) and Nyāya/Vyākaraṇa rule mode, then click{' '}
                      <strong className="text-slate-800">Generate Śābdabodha</strong>.
                    </li>
                    <li>
                      <strong className="text-slate-800">3. Inspect &amp; Correct:</strong>{' '}
                      Review <span className="font-mono-notation">sb_words</span>,{' '}
                      <span className="font-mono-notation">sb_sentence</span>,{' '}
                      <span className="font-mono-notation">sb_discourse</span>, and the Hierarchical
                      Graph; click <strong className="text-slate-800">Correct All Data</strong> to
                      edit any parse, head, or relation.
                    </li>
                    <li>
                      <strong className="text-slate-800">4. Save to GitHub:</strong>{' '}
                      Click <strong className="text-slate-800">Stage Corrected Record</strong>, then
                      open <strong className="text-slate-800">Save to GitHub</strong> to commit
                      records or publish <span className="font-mono-notation">README.md</span>.
                    </li>
                  </ol>
                )}
              </div>

              <div className="text-xs text-slate-500 leading-relaxed px-1">
                Browse or combine sentences from the reference dataset in{' '}
                <button
                  type="button"
                  onClick={() => setActiveSection('corpus')}
                  className="text-blue-800 hover:underline font-medium"
                >
                  Reference Corpus
                </button>{' '}
                or inspect prompt rules in{' '}
                <button
                  type="button"
                  onClick={() => setActiveSection('dataset')}
                  className="text-blue-800 hover:underline font-medium"
                >
                  Prompt Dataset
                </button>
                .
              </div>
            </section>

            {/* Right Results & Correction Column */}
            <section className="lg:col-span-7 space-y-6">
              {error && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3 text-sm text-red-900"
                >
                  <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold">Error generating Śābdabodha</div>
                    <p className="text-red-800 leading-relaxed">{error}</p>
                  </div>
                </div>
              )}

              {isLoading && (
                <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-4">
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-900">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-800" />
                    <span>
                      Synthesizing morphological parses, sb_words, sb_sentence, and
                      unified sb_discourse...
                    </span>
                  </div>
                  <div className="space-y-2.5 pt-2">
                    <div className="h-4 bg-slate-100 rounded w-3/4 animate-pulse" />
                    <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
                    <div className="h-4 bg-slate-100 rounded w-5/6 animate-pulse" />
                  </div>
                </div>
              )}

              {!isLoading && !result && !error && (
                <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-6">
                  <div className="flex items-start gap-4">
                    <div className="p-2.5 bg-slate-100 rounded-md text-slate-700 shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div className="space-y-2">
                      <h2 className="font-display text-xl font-semibold text-slate-900">
                        Ready for Discourse Analysis &amp; Annotation
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                        Click <strong>Generate Śābdabodha</strong> to analyze the Sanskrit
                        sequence using dynamic examples from your reference dataset,
                        inspect the Pada <span className="font-mono-notation">()</span> &rarr;
                        Vākya <span className="font-mono-notation">{'{}'}</span> &rarr;
                        Mahāvākya <span className="font-mono-notation">[]</span> hierarchy,
                        correct any generated mapping inline, and commit verified records
                        to GitHub.
                      </p>
                    </div>
                  </div>

                  <div className="pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-5 text-xs">
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900">
                        01. Parsing &amp; WM
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        Extracts morphological analysis, kāraka roles,{' '}
                        <span className="font-mono-notation">sb_words</span>, and Sanskrit
                        WM representations.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900">
                        02. Sentence SM &amp; Correction
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        Generates <span className="font-mono-notation">sb_sentence</span>{' '}
                        with inline editing on every word, mapping, and explanation.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900">
                        03. Discourse &amp; GitHub Save
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        Merges sentences into one{' '}
                        <span className="font-mono-notation">sb_discourse</span> and
                        commits corrected corpus files to GitHub.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {!isLoading && result && (
                <div className="space-y-6">
                  {/* Correction & Action Bar */}
                  <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span className="font-semibold text-slate-900">
                          {result.correction?.isEdited
                            ? `Corrected (${result.correction.correctedBy})`
                            : 'Model Output'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-notation">{result.modelUsed}</span>
                        {stageFeedback && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 font-medium">
                              {stageFeedback}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setGlobalEditMode((v) => !v);
                            setEditDiscourseSection((v) => !v);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                            globalEditMode
                              ? 'bg-blue-800 text-white border-blue-800'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {globalEditMode ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Done Editing All</span>
                            </>
                          ) : (
                            <>
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Correct All Data</span>
                            </>
                          )}
                        </button>

                        {result.correction?.isEdited && originalResult && (
                          <button
                            type="button"
                            onClick={handleResetCorrections}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
                          >
                            <Undo2 className="w-3.5 h-3.5" />
                            <span>Revert</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={handleExportMarkdown}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
                          title="Download full analysis (including your edits) as Markdown"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{result.correction?.isEdited ? 'Download Corrected MD' : 'Download MD'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleExportJson}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
                          title="Download structured corpus record (including your edits) as JSON"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{result.correction?.isEdited ? 'Download Corrected JSON' : 'Download JSON'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleStageCurrentRecord}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 whitespace-nowrap"
                        >
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          <span>Stage Corrected Record</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsGitHubModalOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
                        >
                          <GitHubIcon className="w-3.5 h-3.5" />
                          <span>Save to GitHub</span>
                        </button>
                      </div>
                    </div>

                    {(globalEditMode || result.correction?.isEdited) && (
                      <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Annotator / Reviewer
                          </label>
                          <input
                            type="text"
                            value={annotatorName}
                            onChange={(e) => setAnnotatorName(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-700"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Correction Notes (optional)
                          </label>
                          <input
                            type="text"
                            value={correctionNotes}
                            onChange={(e) => setCorrectionNotes(e.target.value)}
                            placeholder="e.g. Fixed क्त्वा precedence and Nyāya head binding"
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-700"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Unified Discourse Result */}
                  <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="text-xs text-slate-500 flex items-center gap-2">
                          <span>Section II · Discourse Level</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {result.notationStyle === 'compact'
                              ? 'Compact (_प्रनि_..._वि) Notation'
                              : 'Hierarchical Mahāvākya ([ {} () ])'}
                          </span>
                        </div>
                        <h2 className="font-display text-xl font-semibold text-slate-900 mt-1">
                          Unified Discourse Śābdabodha (sb_discourse)
                        </h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {!globalEditMode && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowTunedStage(false);
                              setShowRawOutput(false);
                              setEditDiscourseSection((v) => !v);
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap ${
                              editDiscourseSection
                                ? 'bg-blue-800 text-white border-blue-800'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {editDiscourseSection ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Done</span>
                              </>
                            ) : (
                              <>
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Correct Discourse</span>
                              </>
                            )}
                          </button>
                        )}
                        {result.tunedStageOutput && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowTunedStage((v) => !v);
                              setShowRawOutput(false);
                              setEditDiscourseSection(false);
                            }}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                              showTunedStage
                                ? 'bg-blue-800 text-white border-blue-800'
                                : 'text-slate-700 bg-white border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {showTunedStage ? 'Modified Discourse' : 'Stage 1 (Tuned Output)'}
                          </button>
                        )}
                        {result.rawOutput && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowRawOutput((v) => !v);
                              setShowTunedStage(false);
                              setEditDiscourseSection(false);
                            }}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                          >
                            {showRawOutput ? 'Structured View' : 'Verbatim Output'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleExportMarkdown}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Export MD</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleExportJson}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Export JSON</span>
                        </button>
                      </div>
                    </div>

                    {showTunedStage && result.tunedStageOutput !== undefined ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-semibold text-slate-700">
                            Stage 1 — Fine-Tuned Model Output (Sentence-Level Baseline Before Prompt Modification)
                          </div>
                          <div className="flex items-center gap-2">
                            {!globalEditMode && (
                              <button
                                type="button"
                                onClick={() => setEditStage1((v) => !v)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border whitespace-nowrap ${
                                  editStage1
                                    ? 'bg-blue-800 text-white border-blue-800'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                }`}
                              >
                                {editStage1 ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>Done</span>
                                  </>
                                ) : (
                                  <>
                                    <Pencil className="w-3 h-3" />
                                    <span>Edit Stage 1</span>
                                  </>
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                triggerFileDownload(
                                  result.tunedStageOutput || '',
                                  'shabdabodha-stage1-tuned.txt',
                                  'text/plain;charset=utf-8'
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap"
                            >
                              <Download className="w-3 h-3" />
                              <span>Download TXT</span>
                            </button>
                          </div>
                        </div>
                        {globalEditMode || editStage1 ? (
                          <textarea
                            rows={10}
                            value={result.tunedStageOutput || ''}
                            onChange={(e) =>
                              updateResult((prev) => ({
                                ...prev,
                                tunedStageOutput: e.target.value,
                              }))
                            }
                            className="w-full p-3 font-mono-notation text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                          />
                        ) : (
                          <pre className="p-4 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono-notation text-slate-800 whitespace-pre-wrap leading-relaxed overflow-x-auto">
                            {result.tunedStageOutput}
                          </pre>
                        )}
                      </div>
                    ) : showRawOutput && result.rawOutput !== undefined ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-semibold text-slate-700">
                            Verbatim Model Output
                          </div>
                          <div className="flex items-center gap-2">
                            {!globalEditMode && (
                              <button
                                type="button"
                                onClick={() => setEditRawOutput((v) => !v)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border whitespace-nowrap ${
                                  editRawOutput
                                    ? 'bg-blue-800 text-white border-blue-800'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                }`}
                              >
                                {editRawOutput ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>Done</span>
                                  </>
                                ) : (
                                  <>
                                    <Pencil className="w-3 h-3" />
                                    <span>Edit Verbatim</span>
                                  </>
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                triggerFileDownload(
                                  result.rawOutput || '',
                                  'shabdabodha-verbatim.txt',
                                  'text/plain;charset=utf-8'
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap"
                            >
                              <Download className="w-3 h-3" />
                              <span>Download TXT</span>
                            </button>
                          </div>
                        </div>
                        {globalEditMode || editRawOutput ? (
                          <textarea
                            rows={10}
                            value={result.rawOutput || ''}
                            onChange={(e) =>
                              updateResult((prev) => ({
                                ...prev,
                                rawOutput: e.target.value,
                              }))
                            }
                            className="w-full p-3 font-mono-notation text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                          />
                        ) : (
                          <pre className="p-4 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono-notation text-slate-800 whitespace-pre-wrap leading-relaxed overflow-x-auto">
                            {result.rawOutput}
                          </pre>
                        )}
                      </div>
                    ) : globalEditMode || editDiscourseSection ? (
                      <div className="space-y-4 text-xs">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            One-Line sb_discourse
                          </label>
                          <textarea
                            rows={4}
                            value={result.sbDiscourse}
                            onChange={(e) =>
                              updateResult((prev) => ({
                                ...prev,
                                sbDiscourse: e.target.value,
                              }))
                            }
                            className="w-full p-3 font-mono-notation text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              Mahāvākya Head (प्र-मुख्य-विशेष्यता)
                            </label>
                            <input
                              type="text"
                              value={result.discourseHead}
                              onChange={(e) =>
                                updateResult((prev) => ({
                                  ...prev,
                                  discourseHead: e.target.value,
                                }))
                              }
                              className="w-full px-3 py-2 font-sanskrit bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              Super-Discourse Connector (प्र-प्र-मुख्य-विशेष्यता)
                            </label>
                            <input
                              type="text"
                              value={result.superDiscourseHead || ''}
                              onChange={(e) =>
                                updateResult((prev) => ({
                                  ...prev,
                                  superDiscourseHead: e.target.value,
                                }))
                              }
                              placeholder="Optional multi-Mahāvākya head"
                              className="w-full px-3 py-2 font-sanskrit bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            Cohesive English Rendering
                          </label>
                          <textarea
                            rows={2}
                            value={result.discourseSummaryEnglish}
                            onChange={(e) =>
                              updateResult((prev) => ({
                                ...prev,
                                discourseSummaryEnglish: e.target.value,
                              }))
                            }
                            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            Discourse Explanation
                          </label>
                          <textarea
                            rows={2}
                            value={result.discourseExplanation || ''}
                            onChange={(e) =>
                              updateResult((prev) => ({
                                ...prev,
                                discourseExplanation: e.target.value,
                              }))
                            }
                            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <BracketTreeViewer
                          expression={result.sbDiscourse}
                          title="One-Line Mahāvākya [ ] · sb_discourse"
                          showTagSummary
                        />

                        {(result.discourseHead ||
                          result.superDiscourseHead ||
                          result.discourseSummaryEnglish ||
                          result.discourseExplanation) && (
                          <div className="pt-4 border-t border-slate-200 space-y-4 text-sm">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                              {result.discourseHead && (
                                <div>
                                  <div className="text-xs font-medium text-slate-500 mb-1">
                                    Mahāvākya Head (प्र-मुख्य-विशेष्यता)
                                  </div>
                                  <div className="font-sanskrit font-medium text-slate-900">
                                    {result.discourseHead}
                                  </div>
                                  {result.superDiscourseHead && (
                                    <div className="text-xs font-sanskrit text-blue-800 mt-1">
                                      प्र-प्र-मुख्य-विशेष्यता: {result.superDiscourseHead}
                                    </div>
                                  )}
                                </div>
                              )}
                              {result.discourseSummaryEnglish && (
                                <div className="sm:col-span-2">
                                  <div className="text-xs font-medium text-slate-500 mb-1">
                                    Cohesive English Rendering
                                  </div>
                                  <p className="text-slate-700 leading-relaxed">
                                    {result.discourseSummaryEnglish}
                                  </p>
                                </div>
                              )}
                            </div>
                            {result.discourseExplanation && (
                              <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded p-3">
                                <span className="font-semibold text-slate-800">
                                  Discourse Synthesis Note:{' '}
                                </span>
                                {result.discourseExplanation}
                              </p>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Hierarchical Discourse Graph & Relations */}
                  <DiscourseFlowDiagram
                    sentences={result.sentences}
                    transitions={result.transitions}
                    sbDiscourse={result.sbDiscourse}
                    discourseHead={result.discourseHead}
                    superDiscourseHead={result.superDiscourseHead}
                    discourseSummaryEnglish={result.discourseSummaryEnglish}
                    editMode={globalEditMode || editDiscourseSection}
                    onUpdateTransitions={handleTransitionsChange}
                    onUpdateDiscourse={(patch) =>
                      updateResult((prev) => ({
                        ...prev,
                        ...patch,
                      }))
                    }
                    onUpdateSentence={handleSentenceChange}
                  />

                  {/* Sentence-level & Word-level Breakdown */}
                  <div className="space-y-5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-slate-900">
                        Section I · Sentence &amp; Word Analysis
                      </h3>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-slate-500 tabular-nums">
                          {result.sentences.length} sentences analyzed
                        </span>
                        <button
                          type="button"
                          onClick={handleAddSentence}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-800 bg-white border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Sentence</span>
                        </button>
                      </div>
                    </div>

                    {result.sentences.map((sentence, idx) => (
                      <SentenceCard
                        key={`${sentence.sentenceId}-${idx}`}
                        sentence={sentence}
                        index={idx}
                        globalEditMode={globalEditMode}
                        onChange={(updated) => handleSentenceChange(idx, updated)}
                        canDelete={result.sentences.length > 1}
                        onDelete={() => handleDeleteSentence(idx)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {activeSection === 'corpus' && (
          <ReferenceCorpusBrowser onLoadInAnalyzer={loadPreset} />
        )}

        {activeSection === 'dataset' && (
          <div className="max-w-4xl space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-slate-900">
                  Prompt Dataset &amp; Discourse Instructions
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Customize the system prompt and annotated sentence-to-discourse few-shot
                  reference sent alongside automatically matched entries from the
                  sentence reference dataset.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSystemPrompt(SYSTEM_EXPERT_PROMPT);
                  setFewShotExample(FEW_SHOT_REFERENCE_EXAMPLE);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Prompt Defaults</span>
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div>
                <label
                  htmlFor="system-prompt-editor"
                  className="block text-sm font-medium text-slate-900 mb-2"
                >
                  Expert System Prompt &amp; Co-Reference Hints
                </label>
                <textarea
                  id="system-prompt-editor"
                  rows={10}
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  className="w-full px-3.5 py-3 text-xs font-mono-notation leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>

              <div className="pt-4 border-t border-slate-200">
                <label
                  htmlFor="fewshot-editor"
                  className="block text-sm font-medium text-slate-900 mb-2"
                >
                  Annotated Sentence &amp; Discourse Reference Example
                </label>
                <textarea
                  id="fewshot-editor"
                  rows={18}
                  value={fewShotExample}
                  onChange={(e) => setFewShotExample(e.target.value)}
                  className="w-full px-3.5 py-3 text-xs font-mono-notation leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>
            </div>
          </div>
        )}

        {activeSection === 'methodology' && (
          <div className="max-w-3xl space-y-6">
            <div>
              <h1 className="font-display text-2xl font-semibold text-slate-900">
                Hierarchical Tagging &amp; Discourse Methodology
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Three-level Śābdabodha bracketing and headedness model extending
                sentence-level analysis into multi-sentence Mahāvākya discourse.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
              <div className="p-6 space-y-3">
                <h2 className="text-base font-semibold text-slate-900">
                  01. Three-Level Bracketing &amp; Headedness Tags
                </h2>
                <div className="text-xs font-mono-notation bg-slate-50 border border-slate-200 rounded p-3 space-y-1 text-slate-800">
                  <div>Sentence (Vākya): {'{(R1 + T1) + (R2 + T2) + (R3 + T3)}'}</div>
                  <div>
                    Discourse (Mahāvākya): [{'{(R1 + T1) + ...}'} + {'{(R1 + T1) + ...}'} +{' '}
                    {'{(R1 + T1) + ...}'}]
                  </div>
                </div>
                <ul className="text-sm text-slate-600 space-y-2 leading-relaxed">
                  <li>
                    <strong className="text-slate-900">
                      1. Pada (P) = <span className="font-mono-notation">()</span> ·{' '}
                      <span className="font-sanskrit">निष्ठ-विशेष्यता</span>:
                    </strong>{' '}
                    Each <span className="font-sanskrit">निष्ठ-विशेष्यता</span> tag is
                    preceded by or associated with a{' '}
                    <span className="font-sanskrit">निष्ठ-प्रकारता</span> tag at the Pada
                    level, except the finite verbal element.
                  </li>
                  <li>
                    <strong className="text-slate-900">
                      2. Vākya (V) = <span className="font-mono-notation">{'{}'}</span> ·{' '}
                      <span className="font-sanskrit">मुख्य-विशेष्यता</span>:
                    </strong>{' '}
                    Never modified or followed by{' '}
                    <span className="font-sanskrit">निष्ठ-प्रकारता</span> within{' '}
                    <span className="font-mono-notation">{'{}'}</span>. Comprises multiple{' '}
                    <span className="font-sanskrit">निष्ठ-विशेष्यता</span> tags; searching
                    for <span className="font-sanskrit">मुख्य-विशेष्यता</span> counts the
                    sentences in the discourse.
                  </li>
                  <li>
                    <strong className="text-slate-900">
                      3. Mahāvākya (MV) = <span className="font-mono-notation">[]</span> ·{' '}
                      <span className="font-sanskrit">प्र-मुख्य-विशेष्यता</span>:
                    </strong>{' '}
                    Never modified or followed by{' '}
                    <span className="font-sanskrit">निष्ठ-प्रकारता</span> within{' '}
                    <span className="font-mono-notation">[]</span>. Connects all{' '}
                    <span className="font-sanskrit">मुख्य-विशेष्यता</span> heads across the
                    discourse (and higher-level Mahāvākyas can connect via{' '}
                    <span className="font-sanskrit">प्र-प्र-मुख्य-विशेष्यता</span>).
                  </li>
                </ul>
              </div>

              <div className="p-6 space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  02. Pronominal Co-Reference (Nyāya View)
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  When the subsequent sentence contains a pronominal co-reference (such as{' '}
                  <span className="font-sanskrit font-medium text-slate-900">सः</span> or{' '}
                  <span className="font-sanskrit font-medium text-slate-900">तम्</span>)
                  pointing to a nominal entity in the preceding sentence, the Nyāya model
                  treats the nominative word (प्रथमान्तपद) as the semantic head, which then
                  acts as the qualifier replacing the co-reference in the connected
                  cognition.
                </p>
              </div>

              <div className="p-6 space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  03. Action Co-Reference &amp; Consequent Synthesis (Vyākaraṇa View)
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  When a discourse marker or adverbial (such as{' '}
                  <span className="font-sanskrit font-medium text-slate-900">ततः</span> or{' '}
                  <span className="font-sanskrit font-medium text-slate-900">तदर्थम्</span>)
                  refers back to the prior verbal action, or expresses a consequent event,
                  the Vyākaraṇa verbal heads (
                  <span className="font-sanskrit">मुख्य-विशेष्यता</span>) are linked via
                  explicit discourse connectives (
                  <span className="font-sanskrit font-medium text-slate-900">समुच्चय</span>
                  ,{' '}
                  <span className="font-sanskrit font-medium text-slate-900">आनन्तर्य</span>
                  ,{' '}
                  <span className="font-sanskrit font-medium text-slate-900">प्रयोजन</span>
                  ,{' '}
                  <span className="font-sanskrit font-medium text-slate-900">कार्यकारण</span>
                  ) under one ultimate{' '}
                  <span className="font-sanskrit font-medium text-slate-900">
                    प्र-मुख्य-विशेष्यता
                  </span>
                  .
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Clean Attribution Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-[1360px] mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Shabdabodha Discourse · Computational Sanskrit Verbal Cognition Workbench
          </span>
          <span className="font-medium text-slate-700">
            Developed by Tapas Khanra · Guidance: Prof. Malhar Kulkarni
          </span>
        </div>
      </footer>

      <GitHubSaveModal
        isOpen={isGitHubModalOpen}
        onClose={() => setIsGitHubModalOpen(false)}
        currentRecord={currentStagedCandidate}
        stagedRecords={stagedRecords}
        onSaveSuccess={() => {
          setStageFeedback('Committed to GitHub.');
        }}
      />
    </div>
  );
}

export default App;
