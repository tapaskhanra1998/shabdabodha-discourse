import type { DiscourseTransition, SentenceShabdabodha } from '../types/shabdabodha';

interface DiscourseFlowDiagramProps {
  sentences: SentenceShabdabodha[];
  transitions: DiscourseTransition[];
  discourseHead: string;
}

export function DiscourseFlowDiagram({
  sentences,
  transitions,
  discourseHead,
}: DiscourseFlowDiagramProps) {
  if (sentences.length === 0) return null;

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
        {discourseHead && (
          <div className="text-xs text-slate-600 font-sanskrit">
            Ultimate Head: <span className="font-semibold text-blue-800">{discourseHead}</span>
          </div>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4">
        {sentences.map((sentence, idx) => {
          const transition = transitions.find(
            (t) => t.fromSentence === sentence.sentenceId
          ) || transitions[idx];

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
                  <div className="flex flex-col items-center w-6 shrink-0" aria-hidden="true">
                    <div className="w-px flex-1 bg-slate-300" />
                    <svg className="w-3 h-3 text-blue-700 my-0.5" viewBox="0 0 12 12" fill="none">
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
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span>{transition.relationNameEnglish}</span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span>{transition.appliedView} view</span>
                      {transition.coreferenceResolution && (
                        <>
                          <span className="text-slate-400" aria-hidden="true">·</span>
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
    </div>
  );
}
