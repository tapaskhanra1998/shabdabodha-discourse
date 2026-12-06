import { Plus, Trash2 } from 'lucide-react';
import type { DiscourseTransition, SentenceShabdabodha } from '../types/shabdabodha';

interface DiscourseFlowDiagramProps {
  sentences: SentenceShabdabodha[];
  transitions: DiscourseTransition[];
  discourseHead: string;
  editMode?: boolean;
  onUpdateTransitions?: (next: DiscourseTransition[]) => void;
}

export function DiscourseFlowDiagram({
  sentences,
  transitions,
  discourseHead,
  editMode = false,
  onUpdateTransitions,
}: DiscourseFlowDiagramProps) {
  if (sentences.length === 0 && !editMode) return null;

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

  return (
    <div className="border border-slate-200 rounded-lg bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-200">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Discourse Binding &amp; Semantic Head Graph
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Sentence-to-sentence co-reference replacement and Nyāya / Vyākaraṇa head propagation
          </p>
        </div>
        <div className="flex items-center gap-3">
          {discourseHead && (
            <div className="text-xs text-slate-600 font-sanskrit">
              Ultimate Head:{' '}
              <span className="font-semibold text-blue-800">{discourseHead}</span>
            </div>
          )}
          {editMode && onUpdateTransitions && (
            <button
              type="button"
              onClick={addTransition}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-800 bg-white border border-slate-200 rounded hover:bg-slate-50"
            >
              <Plus className="w-3 h-3" />
              <span>Add Transition</span>
            </button>
          )}
        </div>
      </div>

      {editMode && onUpdateTransitions ? (
        <div className="mt-4 space-y-3">
          {transitions.length === 0 && (
            <p className="text-xs text-slate-500">
              No transitions recorded. Click &ldquo;Add Transition&rdquo; to define a
              discourse link between sentences.
            </p>
          )}
          {transitions.map((t, idx) => (
            <div
              key={`edit-tr-${idx}`}
              className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-notation font-semibold text-slate-700">
                  Transition #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeTransition(idx)}
                  className="p-1 text-red-700 hover:bg-red-50 rounded"
                  title="Remove transition"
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
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4">
          {sentences.map((sentence, idx) => {
            const transition =
              transitions.find((t) => t.fromSentence === sentence.sentenceId) ||
              transitions[idx];

            return (
              <div key={sentence.sentenceId} className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 p-3.5 bg-slate-50 border border-slate-200 rounded-md">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono-notation text-xs font-semibold text-blue-800 tabular-nums shrink-0">
                      {sentence.sentenceId}
                    </span>
                    <span className="font-sanskrit text-base font-medium text-slate-900">
                      {sentence.sanskritText}
                    </span>
                  </div>
                  {sentence.englishTranslation && (
                    <span className="text-xs text-slate-600">
                      {sentence.englishTranslation}
                    </span>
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
    </div>
  );
}
