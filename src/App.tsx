import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Download,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  DISCOURSE_PRESETS,
  FEW_SHOT_REFERENCE_EXAMPLE,
  SYSTEM_EXPERT_PROMPT,
} from './data/promptDataset';
import type {
  DiscourseShabdabodhaResult,
  ModelCapabilities,
} from './types/shabdabodha';
import { BracketTreeViewer } from './components/BracketTreeViewer';
import { DiscourseFlowDiagram } from './components/DiscourseFlowDiagram';

type ActiveSection = 'analyzer' | 'dataset' | 'examples' | 'methodology';
type PreferredView = 'auto' | 'Nyaya' | 'Vyakarana';
type ModelMode = 'auto' | 'tuned' | 'base';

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
  const [capabilities, setCapabilities] = useState<ModelCapabilities | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiscourseShabdabodhaResult | null>(null);
  const [showRawOutput, setShowRawOutput] = useState(false);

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

  const handleAnalyze = async () => {
    if (!sanskritInput.trim()) {
      setError('Enter two or more Sanskrit sentences to generate discourse Śābdabodha.');
      return;
    }

    setActiveSection('analyzer');
    setIsLoading(true);
    setError(null);
    setShowRawOutput(false);

    try {
      const response = await fetch('/api/shabdabodha/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sanskritInput,
          systemPrompt,
          fewShotExample,
          preferredView,
          modelMode,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(
          payload?.error || `Request failed with status ${response.status}`
        );
      }

      setResult(payload as DiscourseShabdabodhaResult);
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

  const handleExportMarkdown = () => {
    if (!result) return;
    const lines: string[] = [
      '# Shabdabodha Discourse Analysis',
      '',
      `Model: ${result.modelUsed}`,
      '',
      '## Input Discourse',
      result.inputText,
      '',
      '## Sentence Level (sb_words & sb_sentence)',
    ];

    for (const s of result.sentences) {
      lines.push(`### ${s.sentenceId}: ${s.sanskritText}`);
      if (s.englishTranslation) lines.push(`Translation: ${s.englishTranslation}`);
      lines.push('');
      lines.push('Constituents (sb_words):');
      for (const w of s.sbWords) {
        lines.push(
          `- ${w.wordId}: ${w.constituents} | ${w.sanskritMeaning} | ${w.englishMeaning}`
        );
      }
      lines.push('');
      lines.push(`sb_sentence: ${s.sbSentence}`);
      if (s.sentenceMeaningEnglish) {
        lines.push(`Sentence meaning: ${s.sentenceMeaningEnglish}`);
      }
      lines.push('');
    }

    lines.push('## Discourse Level (sb_discourse)');
    lines.push(result.sbDiscourse);
    if (result.discourseHead) lines.push(`Semantic Head: ${result.discourseHead}`);
    if (result.discourseSummaryEnglish) {
      lines.push(`English Summary: ${result.discourseSummaryEnglish}`);
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'shabdabodha-discourse.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadPreset = (sentences: string) => {
    setSanskritInput(sentences);
    setError(null);
    setActiveSection('analyzer');
  };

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
              onClick={() => setActiveSection('examples')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'examples'
                  ? 'text-blue-800 border-b-2 border-blue-800'
                  : 'hover:text-slate-900'
              }`}
            >
              Examples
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
        {(['analyzer', 'dataset', 'examples', 'methodology'] as ActiveSection[]).map(
          (tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveSection(tab)}
              className={`py-1 capitalize whitespace-nowrap shrink-0 ${
                activeSection === tab
                  ? 'text-blue-800 font-semibold'
                  : 'hover:text-slate-900'
              }`}
            >
              {tab === 'dataset' ? 'Prompt Dataset' : tab}
            </button>
          )
        )}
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
                  Connect two or more Sanskrit sentences into a unified{' '}
                  <span className="font-mono-notation text-xs text-slate-800">
                    sb_discourse
                  </span>{' '}
                  representation alongside word constituents (
                  <span className="font-mono-notation text-xs text-slate-800">
                    sb_words
                  </span>
                  ) and sentence parses (
                  <span className="font-mono-notation text-xs text-slate-800">
                    sb_sentence
                  </span>
                  ).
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
                    <span>Load preset:</span>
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
                            : `Endpoint ${capabilities.tunedModelLabel} (needs project/auth in Secrets)`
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
                      setError(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              <div className="text-xs text-slate-500 leading-relaxed px-1">
                Active dataset &amp; joining rules can be inspected or refined in{' '}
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

            {/* Right Results Column */}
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
                      Synthesizing word constituents, sentence cognitions, and unified
                      discourse head...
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
                        Ready for Discourse Analysis
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                        Click <strong>Generate Śābdabodha</strong> to evaluate the
                        loaded Sanskrit sequence using your expert prompt rules and
                        annotated reference dataset.
                      </p>
                    </div>
                  </div>

                  <div className="pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-5 text-xs">
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900">
                        01. Word Constituents
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        Extracts{' '}
                        <span className="font-mono-notation">sb_words</span> (प्रकृति
                        + प्रत्यय) and Sanskrit/English WM glosses per sentence.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900">
                        02. Sentence Cognition
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        Builds{' '}
                        <span className="font-mono-notation">sb_sentence</span> in{' '}
                        <span className="font-sanskrit">प्रकारता-निरूपित-विशेष्यता</span>{' '}
                        notation.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900">
                        03. Discourse Unity
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        Resolves co-references and merges all sentences into one{' '}
                        <span className="font-mono-notation">sb_discourse</span>.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {!isLoading && result && (
                <div className="space-y-6">
                  {/* Unified Discourse Result */}
                  <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="text-xs text-slate-500 flex items-center gap-2">
                          <span>Section II · Discourse Level</span>
                          <span aria-hidden="true">·</span>
                          <span>Model: {result.modelUsed}</span>
                        </div>
                        <h2 className="font-display text-xl font-semibold text-slate-900 mt-1">
                          Unified Discourse Śābdabodha (sb_discourse)
                        </h2>
                      </div>
                      <div className="flex items-center gap-2">
                        {result.rawOutput && (
                          <button
                            type="button"
                            onClick={() => setShowRawOutput((v) => !v)}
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
                          <span>Export</span>
                        </button>
                      </div>
                    </div>

                    {showRawOutput && result.rawOutput ? (
                      <pre className="p-4 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono-notation text-slate-800 whitespace-pre-wrap leading-relaxed overflow-x-auto">
                        {result.rawOutput}
                      </pre>
                    ) : (
                      <>
                        <BracketTreeViewer
                          expression={result.sbDiscourse}
                          title="One-Line sb_discourse"
                        />

                        {(result.discourseHead || result.discourseSummaryEnglish) && (
                          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                            {result.discourseHead && (
                              <div>
                                <div className="text-xs font-medium text-slate-500 mb-1">
                                  Ultimate Semantic Head
                                </div>
                                <div className="font-sanskrit font-medium text-slate-900">
                                  {result.discourseHead}
                                </div>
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
                        )}
                      </>
                    )}
                  </div>

                  {/* Discourse Flow Diagram */}
                  <DiscourseFlowDiagram
                    sentences={result.sentences}
                    transitions={result.transitions}
                    discourseHead={result.discourseHead}
                  />

                  {/* Sentence-level & Word-level Breakdown */}
                  <div className="space-y-5">
                    <div className="flex items-baseline justify-between">
                      <h3 className="font-display text-lg font-semibold text-slate-900">
                        Section I · Sentence &amp; Word Analysis
                      </h3>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {result.sentences.length} sentences analyzed
                      </span>
                    </div>

                    {result.sentences.map((sentence) => (
                      <article
                        key={sentence.sentenceId}
                        className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-slate-200">
                          <div className="flex items-baseline gap-3">
                            <span className="font-mono-notation text-xs font-semibold text-blue-800 tabular-nums">
                              {sentence.sentenceId}
                            </span>
                            <h4 className="font-sanskrit text-lg font-medium text-slate-900">
                              {sentence.sanskritText}
                            </h4>
                          </div>
                          {sentence.englishTranslation && (
                            <span className="text-sm text-slate-600">
                              {sentence.englishTranslation}
                            </span>
                          )}
                        </div>

                        {sentence.sbWords.length > 0 && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                              <thead>
                                <tr className="border-b border-slate-200 text-slate-500 font-medium">
                                  <th className="py-2 pr-3 whitespace-nowrap">ID</th>
                                  <th className="py-2 pr-4 whitespace-nowrap">
                                    Constituents (sb_words)
                                  </th>
                                  <th className="py-2 pr-4">
                                    Meaning Construction (Sanskrit)
                                  </th>
                                  <th className="py-2">English Meaning</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {sentence.sbWords.map((word) => (
                                  <tr key={word.wordId} className="align-top">
                                    <td className="py-2.5 pr-3 font-mono-notation text-slate-500 tabular-nums whitespace-nowrap">
                                      {word.wordId}
                                    </td>
                                    <td className="py-2.5 pr-4 font-sanskrit font-medium text-slate-900 whitespace-nowrap">
                                      {word.constituents}
                                    </td>
                                    <td className="py-2.5 pr-4 font-mono-notation text-slate-800 leading-relaxed">
                                      {word.sanskritMeaning}
                                    </td>
                                    <td className="py-2.5 text-slate-600 leading-relaxed">
                                      {word.englishMeaning}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {sentence.sbSentence && (
                          <BracketTreeViewer
                            expression={sentence.sbSentence}
                            title={`sb_sentence (${sentence.sentenceId})`}
                          />
                        )}

                        {sentence.sentenceMeaningEnglish && (
                          <p className="text-xs text-slate-600 leading-relaxed">
                            <span className="font-semibold text-slate-800">
                              Sentence meaning in English:{' '}
                            </span>
                            {sentence.sentenceMeaningEnglish}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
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
                  reference sent with each request.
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

        {activeSection === 'examples' && (
          <div className="max-w-4xl space-y-6">
            <div>
              <h1 className="font-display text-2xl font-semibold text-slate-900">
                Curated Discourse Corpus
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Select any multi-sentence Sanskrit sequence to load into the analyzer.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {DISCOURSE_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="text-xs text-slate-500">{preset.subtitle}</div>
                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      {preset.title}
                    </h2>
                    <pre className="p-3 bg-slate-50 border border-slate-200 rounded text-sm font-sanskrit text-slate-900 whitespace-pre-wrap leading-relaxed">
                      {preset.sentences}
                    </pre>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {preset.notes}
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => loadPreset(preset.sentences)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-800 rounded-md hover:bg-blue-900 transition-colors whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Load in Analyzer</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeSection === 'methodology' && (
          <div className="max-w-3xl space-y-6">
            <div>
              <h1 className="font-display text-2xl font-semibold text-slate-900">
                Discourse Joining Methodology
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Formal linguistic rules governing multi-sentence Śābdabodha synthesis.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
              <div className="p-6 space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  01. Pronominal Co-Reference (Nyāya View)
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
                  02. Action Co-Reference (Vyākaraṇa View)
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  When a discourse marker or adverbial (such as{' '}
                  <span className="font-sanskrit font-medium text-slate-900">ततः</span> or{' '}
                  <span className="font-sanskrit font-medium text-slate-900">तदर्थम्</span>)
                  refers back to the verbal action denoted in the prior sentence, the
                  Vyākaraṇa view treats the verb (आख्यातार्थ-व्यापार) as head and embeds that
                  prior action as qualifier to the subsequent co-reference.
                </p>
              </div>

              <div className="p-6 space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  03. Consequent Action Synthesis
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  When sentences express sequential or purposive events without direct
                  pronominal overlap, Vyākaraṇa verbal heads are linked via discourse
                  connectives such as{' '}
                  <span className="font-sanskrit font-medium text-slate-900">समुच्चय</span>
                  ,{' '}
                  <span className="font-sanskrit font-medium text-slate-900">आनन्तर्य</span>
                  , and{' '}
                  <span className="font-sanskrit font-medium text-slate-900">प्रयोजन</span>{' '}
                  into a single one-line{' '}
                  <span className="font-mono-notation text-xs">sb_discourse</span> with one
                  ultimate semantic head.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
