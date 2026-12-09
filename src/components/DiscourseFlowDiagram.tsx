import { Fragment, useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  GitFork,
  ImageDown,
  ListTree,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  DiscourseTransition,
  SentenceShabdabodha,
  WordConstituent,
} from '../types/shabdabodha';
import {
  buildHierarchicalGraphSvg,
  downloadHierarchicalGraphPng,
  downloadHierarchicalGraphSvg,
} from '../utils/graphSvgExporter';

interface DiscourseFlowDiagramProps {
  sentences: SentenceShabdabodha[];
  transitions: DiscourseTransition[];
  sbDiscourse?: string;
  discourseHead: string;
  superDiscourseHead?: string;
  discourseSummaryEnglish?: string;
  editMode?: boolean;
  onUpdateTransitions?: (next: DiscourseTransition[]) => void;
  onUpdateDiscourse?: (patch: {
    sbDiscourse?: string;
    discourseHead?: string;
    superDiscourseHead?: string;
    discourseSummaryEnglish?: string;
  }) => void;
  onUpdateSentence?: (idx: number, updated: SentenceShabdabodha) => void;
}

type GraphViewTab = 'hierarchy' | 'svg-preview' | 'sequential' | 'edit';

export function DiscourseFlowDiagram({
  sentences,
  transitions,
  sbDiscourse = '',
  discourseHead,
  superDiscourseHead,
  discourseSummaryEnglish,
  editMode = false,
  onUpdateTransitions,
  onUpdateDiscourse,
  onUpdateSentence,
}: DiscourseFlowDiagramProps) {
  const [selectedTab, setSelectedTab] = useState<GraphViewTab>('hierarchy');
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [inspectedNode, setInspectedNode] = useState<{
    kind: 'mahavakya' | 'vakya' | 'pada' | 'relation';
    title: string;
    tag: string;
    detail: string;
    subtext?: string;
  } | null>(null);

  const exportInput = useMemo(
    () => ({
      sentences,
      transitions,
      sbDiscourse,
      discourseHead,
      superDiscourseHead,
      discourseSummaryEnglish,
    }),
    [
      sentences,
      transitions,
      sbDiscourse,
      discourseHead,
      superDiscourseHead,
      discourseSummaryEnglish,
    ]
  );

  const svgMarkup = useMemo(() => {
    if (sentences.length === 0) return '';
    return buildHierarchicalGraphSvg(exportInput);
  }, [exportInput, sentences.length]);

  if (sentences.length === 0 && !editMode) return null;

  const activeTab: GraphViewTab = selectedTab;

  const handleDownloadSvg = () => {
    setExportError(null);
    downloadHierarchicalGraphSvg(exportInput);
  };

  const handleDownloadPng = async () => {
    setExportError(null);
    setIsExportingPng(true);
    try {
      await downloadHierarchicalGraphPng(exportInput);
    } catch (err: unknown) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to export PNG diagram.'
      );
    } finally {
      setIsExportingPng(false);
    }
  };

  const updateTransition = (idx: number, patch: Partial<DiscourseTransition>) => {
    if (!onUpdateTransitions) return;
    onUpdateTransitions(
      transitions.map((t, i) => (i === idx ? { ...t, ...patch } : t))
    );
  };

  const addTransition = () => {
    if (!onUpdateTransitions) return;
    const nextIdx = transitions.length + 1;
    onUpdateTransitions([
      ...transitions,
      {
        fromSentence: `S${nextIdx}`,
        toSentence: `S${nextIdx + 1}`,
        relationNameSanskrit: 'समुच्चय',
        relationNameEnglish: 'Conjunction',
        appliedView: 'Vyakarana',
        coreferenceResolution: '',
        explanation: '',
      },
    ]);
  };

  const removeTransition = (idx: number) => {
    if (!onUpdateTransitions) return;
    onUpdateTransitions(transitions.filter((_, i) => i !== idx));
  };

  const getWordCorefMatch = (
    word: WordConstituent,
    sentenceId: string
  ): DiscourseTransition | undefined => {
    return transitions.find((t) => {
      if (t.toSentence !== sentenceId && t.fromSentence !== sentenceId) return false;
      if (!t.coreferenceResolution) return false;
      const surface = (word.surfaceForm || word.constituents.split('+')[0] || '').trim();
      return surface.length >= 1 && t.coreferenceResolution.includes(surface);
    });
  };

  return (
    <div className="border border-slate-200 rounded-lg bg-white p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Hierarchical Śābdabodha Graph &amp; Links
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Mahāvākya (<span className="font-mono-notation">[]</span> · प्र-मुख्य-विशेष्यता)
            &rarr; Vākya (<span className="font-mono-notation">{'{}'}</span> · मुख्य-विशेष्यता)
            &rarr; Pada (<span className="font-mono-notation">()</span> · निष्ठ-विशेष्यता)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md text-xs">
            <button
              type="button"
              onClick={() => setSelectedTab('hierarchy')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'hierarchy'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>Hierarchical Graph</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedTab('svg-preview')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'svg-preview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ImageDown className="w-3.5 h-3.5" />
              <span>Diagram Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedTab('sequential')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'sequential'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListTree className="w-3.5 h-3.5" />
              <span>Sequential Flow</span>
            </button>
            {(onUpdateTransitions || onUpdateDiscourse || onUpdateSentence) && (
              <button
                type="button"
                onClick={() => setSelectedTab('edit')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'edit'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Graph &amp; Links</span>
              </button>
            )}
          </div>

          {sentences.length > 0 && (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
                title="Download scalable vector graph with full Śābdabodha and links"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download SVG</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={isExportingPng}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                title="Download high-resolution PNG image of the hierarchical graph"
              >
                <ImageDown className="w-3.5 h-3.5" />
                <span>{isExportingPng ? 'Exporting...' : 'Download PNG'}</span>
              </button>
            </div>
          )}

          {activeTab === 'edit' && onUpdateTransitions && (
            <button
              type="button"
              onClick={addTransition}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-800 bg-white border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>Add Link</span>
            </button>
          )}
        </div>
      </div>

      {exportError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800">
          {exportError}
        </div>
      )}

      {/* VIEW 1: INTERACTIVE HIERARCHICAL TREE GRAPH WITH FULL SHABDABODHA WRITING */}
      {activeTab === 'hierarchy' && (
        <div className="space-y-4">
          {/* Level 0 (Optional Super-Discourse) + Level 3: Mahavakya Root Node */}
          <div className="flex flex-col items-center">
            {superDiscourseHead && (
              <>
                <div className="px-4 py-2 bg-slate-900 text-white rounded-md text-center max-w-lg">
                  <div className="text-[10px] font-mono-notation text-slate-300">
                    Super-Discourse Connector · प्र-प्र-मुख्य-विशेष्यता
                  </div>
                  <div className="font-sanskrit text-xs font-medium mt-0.5">
                    {superDiscourseHead}
                  </div>
                </div>
                <svg className="w-6 h-5 text-slate-400" viewBox="0 0 24 20" fill="none">
                  <path
                    d="M12 0v18m0 0l-4-4m4 4l4-4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                </svg>
              </>
            )}

            <button
              type="button"
              onClick={() =>
                setInspectedNode({
                  kind: 'mahavakya',
                  title: 'Mahāvākya Ultimate Head [MV]',
                  tag: 'प्र-मुख्य-विशेष्यता',
                  detail:
                    sbDiscourse ||
                    discourseHead ||
                    'Unified discourse semantic head connecting all sentence मुख्य-विशेष्यता heads.',
                  subtext: discourseSummaryEnglish,
                })
              }
              className="w-full text-left p-4 bg-blue-50/70 border border-blue-300 rounded-lg hover:border-blue-600 transition-colors space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-notation text-[11px] font-semibold text-blue-900">
                  Mahāvākya [ ] · प्र-मुख्य-विशेष्यता
                </span>
                <span className="text-[11px] text-blue-800 tabular-nums font-medium">
                  Connects {sentences.length} मुख्य-विशेष्यता heads
                </span>
              </div>
              <div className="font-sanskrit text-base font-semibold text-slate-900">
                {discourseHead || 'प्र-मुख्य-विशेष्यता'}
              </div>
              {discourseSummaryEnglish && (
                <p className="text-xs text-slate-600 leading-relaxed">
                  {discourseSummaryEnglish}
                </p>
              )}
              {sbDiscourse && (
                <div className="p-2.5 bg-white border border-blue-200 rounded text-[11.5px] font-mono-notation text-slate-900 leading-relaxed break-words">
                  <div className="text-[10px] font-semibold text-blue-800 mb-1">
                    Unified Discourse Śābdabodha (sb_discourse)
                  </div>
                  {sbDiscourse}
                </div>
              )}
            </button>
          </div>

          {/* SVG Hierarchical Branch Connectors from Root to Vakyas */}
          {sentences.length > 1 && (
            <div className="hidden lg:block px-10" aria-hidden="true">
              <svg
                viewBox="0 0 600 36"
                preserveAspectRatio="none"
                className="w-full h-9 text-slate-300"
              >
                <line x1="300" y1="0" x2="300" y2="14" stroke="currentColor" strokeWidth="2" />
                <line
                  x1={Math.round(300 / sentences.length)}
                  y1="14"
                  x2={Math.round(600 - 300 / sentences.length)}
                  y2="14"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                {sentences.map((_, i) => {
                  const x = Math.round(((i + 0.5) / sentences.length) * 600);
                  return (
                    <g key={`branch-${i}`}>
                      <line
                        x1={x}
                        y1="14"
                        x2={x}
                        y2="33"
                        stroke="currentColor"
                        strokeWidth="2"
                      />
                      <polygon points={`${x - 4},29 ${x + 4},29 ${x},36`} fill="#1e40af" />
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Tier 2 (Vakya {} with full sb_sentence) + Direct Inter-Sentence Links + Tier 1 (Pada ()) */}
          <div className="overflow-x-auto pb-2">
            <div className="flex flex-col lg:flex-row lg:items-start gap-3 min-w-0">
              {sentences.map((sentence, sIdx) => {
                const linkToNext =
                  sIdx < sentences.length - 1
                    ? transitions.find(
                        (t) =>
                          t.fromSentence === sentence.sentenceId &&
                          t.toSentence === sentences[sIdx + 1]?.sentenceId
                      ) || transitions[sIdx]
                    : undefined;

                const outgoing = transitions.filter(
                  (t) => t.fromSentence === sentence.sentenceId
                );
                const incoming = transitions.filter(
                  (t) => t.toSentence === sentence.sentenceId
                );

                return (
                  <Fragment key={`${sentence.sentenceId}-${sIdx}`}>
                    <div className="flex-1 min-w-[270px] border border-slate-200 rounded-lg bg-slate-50/60 p-3.5 flex flex-col gap-3">
                      {/* Vakya {} Node with full sb_sentence */}
                      <button
                        type="button"
                        onClick={() =>
                          setInspectedNode({
                            kind: 'vakya',
                            title: `Vākya ${sentence.sentenceId} { }`,
                            tag: sentence.sentenceHead || 'मुख्य-विशेष्यता',
                            detail: sentence.sbSentence || '(No sb_sentence generated)',
                            subtext: sentence.sentenceMeaningEnglish || sentence.explanation,
                          })
                        }
                        className="w-full text-left p-3 bg-white border border-slate-300 rounded-md hover:border-blue-700 transition-colors space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-notation text-xs font-semibold text-blue-800">
                            {sentence.sentenceId} {'{V}'}
                          </span>
                          <span className="font-sanskrit text-[11px] font-semibold text-slate-700">
                            {sentence.sentenceHead || 'मुख्य-विशेष्यता'}
                          </span>
                        </div>
                        <div className="font-sanskrit text-sm font-semibold text-slate-900 leading-snug">
                          {sentence.sanskritText}
                        </div>
                        {sentence.englishTranslation && (
                          <div className="text-[11px] text-slate-500 leading-snug">
                            {sentence.englishTranslation}
                          </div>
                        )}

                        {/* Sentence-level Shabdabodha writing rendered directly inside graph node */}
                        <div className="p-2 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono-notation text-slate-800 leading-relaxed break-words">
                          <div className="text-[10px] font-semibold text-blue-800 mb-0.5">
                            sb_sentence ({sentence.sentenceId})
                          </div>
                          {sentence.sbSentence || '—'}
                        </div>

                        {(incoming.length > 0 || outgoing.length > 0) && (
                          <div className="pt-1.5 border-t border-slate-100 text-[11px] text-slate-600 space-y-0.5">
                            {incoming.map((inc, ii) => (
                              <div key={`inc-${ii}`}>
                                &larr; From {inc.fromSentence}:{' '}
                                <span className="font-sanskrit font-medium text-blue-800">
                                  {inc.relationNameSanskrit}
                                </span>
                                {inc.coreferenceResolution && (
                                  <span className="text-slate-500">
                                    {' '}
                                    · {inc.coreferenceResolution}
                                  </span>
                                )}
                              </div>
                            ))}
                            {outgoing.map((out, oi) => (
                              <div key={`out-${oi}`}>
                                &rarr; To {out.toSentence}:{' '}
                                <span className="font-sanskrit font-medium text-blue-800">
                                  {out.relationNameSanskrit}
                                </span>
                                {out.coreferenceResolution && (
                                  <span className="text-slate-500">
                                    {' '}
                                    · {out.coreferenceResolution}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </button>

                      {/* Connector Line down to Pada () Nodes */}
                      {sentence.sbWords.length > 0 && (
                        <div className="flex justify-center" aria-hidden="true">
                          <div className="w-px h-3 bg-slate-300" />
                        </div>
                      )}

                      {/* Tier 1: Pada () Leaf Nodes with full WM Shabdabodha writing */}
                      <div className="space-y-2">
                        {sentence.sbWords.map((word, wIdx) => {
                          const coref = getWordCorefMatch(word, sentence.sentenceId);
                          return (
                            <button
                              key={`${sentence.sentenceId}-pada-${wIdx}`}
                              type="button"
                              onClick={() =>
                                setInspectedNode({
                                  kind: 'pada',
                                  title: `Pada ${sentence.sentenceId}.${word.wordId} ( )`,
                                  tag: word.grammaticalRole || 'निष्ठ-विशेष्यता',
                                  detail: word.sanskritMeaning,
                                  subtext: word.englishMeaning,
                                })
                              }
                              className={`w-full text-left p-2.5 rounded border text-xs transition-colors space-y-1 ${
                                coref
                                  ? 'bg-blue-50/60 border-blue-300 hover:border-blue-600'
                                  : 'bg-white border-slate-200 hover:border-slate-400'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-sanskrit font-semibold text-slate-900">
                                  ({word.constituents})
                                </span>
                                <span className="font-mono-notation text-[10px] text-slate-500 shrink-0">
                                  {word.wordId} · {word.grammaticalRole || 'पद'}
                                </span>
                              </div>
                              {coref?.coreferenceResolution && (
                                <div className="text-[11px] font-sanskrit font-medium text-blue-800">
                                  Link: {coref.coreferenceResolution}
                                </div>
                              )}
                              <div className="text-[11px] text-slate-700 font-mono-notation leading-relaxed break-words">
                                {word.sanskritMeaning}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Directed Inter-Sentence Link Bridge between Sentence Columns */}
                    {sIdx < sentences.length - 1 && (
                      <div className="flex lg:flex-col items-center justify-center lg:w-32 lg:pt-16 shrink-0 py-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (!linkToNext) return;
                            setInspectedNode({
                              kind: 'relation',
                              title: `Link: ${linkToNext.fromSentence} → ${linkToNext.toSentence}`,
                              tag: `${linkToNext.relationNameSanskrit} (${linkToNext.appliedView})`,
                              detail: linkToNext.coreferenceResolution
                                ? `Co-reference Replacement: ${linkToNext.coreferenceResolution}`
                                : linkToNext.relationNameEnglish,
                              subtext: linkToNext.explanation,
                            });
                          }}
                          className="w-full p-2 bg-white border border-blue-300 hover:border-blue-600 rounded-md text-center transition-colors space-y-1"
                        >
                          <div className="flex items-center justify-center gap-1 text-[10px] font-mono-notation font-semibold text-blue-800">
                            <span>{sentence.sentenceId}</span>
                            <ArrowRight className="w-3 h-3" />
                            <span>{sentences[sIdx + 1]?.sentenceId}</span>
                          </div>
                          {linkToNext ? (
                            <>
                              <div className="font-sanskrit text-xs font-semibold text-slate-900 leading-snug">
                                {linkToNext.relationNameSanskrit}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {linkToNext.appliedView} View
                              </div>
                              {linkToNext.coreferenceResolution && (
                                <div className="font-sanskrit text-[10.5px] font-medium text-blue-800 pt-1 border-t border-slate-100 break-words">
                                  {linkToNext.coreferenceResolution}
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="text-[10px] text-slate-500">Discourse Link</div>
                          )}
                        </button>
                      </div>
                    )}
                  </Fragment>
                );
              })}
            </div>
          </div>

          {/* Click-to-Inspect Panel */}
          {inspectedNode && (
            <div className="p-4 bg-slate-50 border border-slate-300 rounded-md space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    {inspectedNode.title}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-sanskrit font-medium text-blue-800">
                    {inspectedNode.tag}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedNode(null)}
                  className="text-slate-500 hover:text-slate-900"
                >
                  Dismiss
                </button>
              </div>
              <div className="font-mono-notation text-slate-800 break-words leading-relaxed">
                {inspectedNode.detail}
              </div>
              {inspectedNode.subtext && (
                <p className="text-slate-600 leading-relaxed">{inspectedNode.subtext}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: FULL VECTOR DIAGRAM SHEET PREVIEW (EXACT DOWNLOADABLE GRAPH) */}
      {activeTab === 'svg-preview' && svgMarkup && (
        <div className="space-y-3">
          <p className="text-xs text-slate-600">
            Printable vector diagram presenting unified{' '}
            <span className="font-mono-notation">sb_discourse</span>, each sentence&apos;s{' '}
            <span className="font-mono-notation">sb_sentence</span>,{' '}
            <span className="font-mono-notation">sb_words</span>, and directed co-reference
            links. Use <strong>Download SVG</strong> or <strong>Download PNG</strong> above to
            export.
          </p>
          <div className="border border-slate-200 rounded-lg bg-slate-50 overflow-auto max-h-[720px] p-2">
            <img
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`}
              alt="Hierarchical Śābdabodha Discourse Graph presenting each sentence's Śābdabodha and inter-sentence links"
              className="max-w-none h-auto"
            />
          </div>
        </div>
      )}

      {/* VIEW 3: SEQUENTIAL FLOW */}
      {activeTab === 'sequential' && (
        <div className="grid grid-cols-1 gap-4">
          {sentences.map((sentence, idx) => {
            const transition =
              transitions.find((t) => t.fromSentence === sentence.sentenceId) ||
              transitions[idx];

            return (
              <div key={sentence.sentenceId} className="space-y-3">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono-notation text-xs font-semibold text-blue-800 tabular-nums shrink-0">
                        {sentence.sentenceId}
                      </span>
                      <span className="font-sanskrit text-base font-medium text-slate-900">
                        {sentence.sanskritText}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-600">
                      {sentence.sentenceHead && (
                        <span className="font-sanskrit font-medium text-slate-800">
                          {sentence.sentenceHead}
                        </span>
                      )}
                      {sentence.englishTranslation && (
                        <span>{sentence.englishTranslation}</span>
                      )}
                    </div>
                  </div>
                  {sentence.sbSentence && (
                    <div className="p-2 bg-white border border-slate-200 rounded text-[11.5px] font-mono-notation text-slate-800 break-words leading-relaxed">
                      {sentence.sbSentence}
                    </div>
                  )}
                </div>

                {idx < sentences.length - 1 && transition && (
                  <div className="flex items-stretch gap-3 pl-4 sm:pl-6">
                    <div
                      className="flex flex-col items-center w-6 shrink-0"
                      aria-hidden="true"
                    >
                      <div className="w-px flex-1 bg-slate-300" />
                      <svg
                        className="w-3 h-3 text-blue-700 my-0.5"
                        viewBox="0 0 12 12"
                        fill="none"
                      >
                        <path
                          d="M6 1v9m0 0L2.5 6.5M6 10l3.5-3.5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <div className="w-px flex-1 bg-slate-300" />
                    </div>
                    <div className="flex-1 py-2 text-xs text-slate-700 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-slate-900 font-medium">
                        <span className="font-sanskrit text-blue-800">
                          {transition.relationNameSanskrit}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span>{transition.relationNameEnglish}</span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span>{transition.appliedView} view</span>
                        {transition.coreferenceResolution && (
                          <>
                            <span className="text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-sanskrit text-slate-700">
                              {transition.coreferenceResolution}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        {transition.explanation}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 4: EDIT GRAPH NODES & INTER-SENTENCE LINKS */}
      {activeTab === 'edit' && (
        <div className="space-y-5">
          {onUpdateDiscourse && (
            <div className="p-3.5 bg-blue-50/50 border border-blue-200 rounded-md space-y-3 text-xs">
              <div className="font-semibold text-blue-950">
                Mahāvākya Graph Root (प्र-मुख्य-विशेष्यता &amp; sb_discourse)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Mahāvākya Head (प्र-मुख्य-विशेष्यता)
                  </label>
                  <input
                    type="text"
                    value={discourseHead}
                    onChange={(e) =>
                      onUpdateDiscourse({ discourseHead: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded font-sanskrit"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Super-Discourse Connector (प्र-प्र-मुख्य-विशेष्यता)
                  </label>
                  <input
                    type="text"
                    value={superDiscourseHead || ''}
                    onChange={(e) =>
                      onUpdateDiscourse({ superDiscourseHead: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded font-sanskrit"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Unified sb_discourse Shown in Graph Root
                </label>
                <textarea
                  rows={3}
                  value={sbDiscourse}
                  onChange={(e) =>
                    onUpdateDiscourse({ sbDiscourse: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded font-mono-notation"
                />
              </div>
            </div>
          )}

          {onUpdateSentence && sentences.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-700">
                Sentence Nodes in Graph (Vākya {'{}'} · sb_sentence)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {sentences.map((s, sIdx) => (
                  <div
                    key={`graph-edit-s-${sIdx}`}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-notation font-semibold text-blue-800">
                        {s.sentenceId} {'{V}'}
                      </span>
                      <input
                        type="text"
                        value={s.sentenceHead || ''}
                        onChange={(e) =>
                          onUpdateSentence(sIdx, {
                            ...s,
                            sentenceHead: e.target.value,
                          })
                        }
                        placeholder="मुख्य-विशेष्यता"
                        className="w-44 px-2 py-1 bg-white border border-slate-200 rounded font-sanskrit text-[11px]"
                      />
                    </div>
                    <input
                      type="text"
                      value={s.sanskritText}
                      onChange={(e) =>
                        onUpdateSentence(sIdx, { ...s, sanskritText: e.target.value })
                      }
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded font-sanskrit"
                    />
                    <textarea
                      rows={2}
                      value={s.sbSentence}
                      onChange={(e) =>
                        onUpdateSentence(sIdx, { ...s, sbSentence: e.target.value })
                      }
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded font-mono-notation text-[11px]"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {onUpdateTransitions && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-700">
                Inter-Sentence Links
              </div>
              {transitions.length === 0 && (
                <p className="text-xs text-slate-500">
                  No links recorded. Click &ldquo;Add Link&rdquo; to define a discourse link
                  between sentences.
                </p>
              )}
              {transitions.map((t, idx) => (
            <div
              key={`edit-tr-${idx}`}
              className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-notation font-semibold text-slate-700">
                  Link #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeTransition(idx)}
                  className="p-1 text-red-700 hover:bg-red-50 rounded"
                  title="Remove link"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">From</label>
                  <input
                    type="text"
                    value={t.fromSentence}
                    onChange={(e) =>
                      updateTransition(idx, { fromSentence: e.target.value })
                    }
                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded font-mono-notation"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">To</label>
                  <input
                    type="text"
                    value={t.toSentence}
                    onChange={(e) =>
                      updateTransition(idx, { toSentence: e.target.value })
                    }
                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded font-mono-notation"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">View</label>
                  <select
                    value={t.appliedView}
                    onChange={(e) =>
                      updateTransition(idx, {
                        appliedView: e.target.value as
                          | 'Nyaya'
                          | 'Vyakarana'
                          | 'Consequent Action',
                      })
                    }
                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded"
                  >
                    <option value="Nyaya">Nyāya</option>
                    <option value="Vyakarana">Vyākaraṇa</option>
                    <option value="Consequent Action">Consequent Action</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Relation (Sanskrit)
                  </label>
                  <input
                    type="text"
                    value={t.relationNameSanskrit}
                    onChange={(e) =>
                      updateTransition(idx, { relationNameSanskrit: e.target.value })
                    }
                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded font-sanskrit"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Relation (English)
                  </label>
                  <input
                    type="text"
                    value={t.relationNameEnglish}
                    onChange={(e) =>
                      updateTransition(idx, { relationNameEnglish: e.target.value })
                    }
                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Co-Reference Replacement
                  </label>
                  <input
                    type="text"
                    value={t.coreferenceResolution || ''}
                    onChange={(e) =>
                      updateTransition(idx, { coreferenceResolution: e.target.value })
                    }
                    placeholder="e.g. सः → रामः"
                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded font-sanskrit"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Transition Explanation
                </label>
                <textarea
                  rows={2}
                  value={t.explanation}
                  onChange={(e) =>
                    updateTransition(idx, { explanation: e.target.value })
                  }
                  className="w-full px-2 py-1 bg-white border border-slate-200 rounded"
                />
              </div>
            </div>
          ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
