import { useState } from 'react';
import { Pencil, Plus, Trash2, Check, Download } from 'lucide-react';
import type { SentenceShabdabodha, WordConstituent } from '../types/shabdabodha';
import { BracketTreeViewer } from './BracketTreeViewer';

interface SentenceCardProps {
  sentence: SentenceShabdabodha;
  index: number;
  globalEditMode: boolean;
  onChange: (updated: SentenceShabdabodha) => void;
  onDelete?: () => void;
  canDelete: boolean;
}

export function SentenceCard({
  sentence,
  index,
  globalEditMode,
  onChange,
  onDelete,
  canDelete,
}: SentenceCardProps) {
  const [localEdit, setLocalEdit] = useState(false);
  const [editHeader, setEditHeader] = useState(false);
  const [editParsing, setEditParsing] = useState(false);
  const [editWords, setEditWords] = useState(false);
  const [editSentenceSb, setEditSentenceSb] = useState(false);

  const isEditingAll = globalEditMode || localEdit;
  const isEditingHeader = isEditingAll || editHeader;
  const isEditingParsing = isEditingAll || editParsing;
  const isEditingWords = isEditingAll || editWords;
  const isEditingSb = isEditingAll || editSentenceSb;

  const updateField = <K extends keyof SentenceShabdabodha>(
    field: K,
    value: SentenceShabdabodha[K]
  ) => {
    onChange({
      ...sentence,
      [field]: value,
    });
  };

  const updateWord = (wordIndex: number, patch: Partial<WordConstituent>) => {
    const nextWords = sentence.sbWords.map((w, i) =>
      i === wordIndex ? { ...w, ...patch } : w
    );
    updateField('sbWords', nextWords);
  };

  const addWord = () => {
    const nextId = `W${sentence.sbWords.length + 1}`;
    updateField('sbWords', [
      ...sentence.sbWords,
      {
        wordId: nextId,
        surfaceForm: '',
        constituents: '',
        sanskritMeaning: '',
        englishMeaning: '',
        grammaticalRole: '',
      },
    ]);
  };

  const removeWord = (wordIndex: number) => {
    updateField(
      'sbWords',
      sentence.sbWords.filter((_, i) => i !== wordIndex)
    );
  };

  const handleDownloadSentence = () => {
    const lines: string[] = [
      `# ${sentence.sentenceId || `S${index + 1}`}: ${sentence.sanskritText}`,
      '',
      sentence.englishTranslation ? `English Translation: ${sentence.englishTranslation}` : '',
      sentence.sentenceHead ? `Vākya Head (मुख्य-विशेष्यता): ${sentence.sentenceHead}` : '',
      '',
      '## Parsing',
      sentence.morphologicalAnalysis ? `Morphological Analysis:\n${sentence.morphologicalAnalysis}\n` : '',
      sentence.karakaMapping ? `Kāraka Mapping:\n${sentence.karakaMapping}\n` : '',
      sentence.dependencyStructure ? `Dependency Structure:\n${sentence.dependencyStructure}\n` : '',
      '## Pada Constituents (sb_words)',
      ...sentence.sbWords.map(
        (w) =>
          `- ${w.wordId}: ${w.constituents}${w.grammaticalRole ? ` [${w.grammaticalRole}]` : ''} | ${w.sanskritMeaning} | ${w.englishMeaning}`
      ),
      '',
      '## Vākya Śābdabodha (sb_sentence)',
      sentence.sbSentence,
      '',
      sentence.sentenceMeaningEnglish ? `Sentence Meaning: ${sentence.sentenceMeaningEnglish}` : '',
      sentence.explanation ? `Explanation: ${sentence.explanation}` : '',
    ].filter((l, i, arr) => !(l === '' && arr[i - 1] === ''));

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(sentence.sentenceId || `S${index + 1}`).toLowerCase()}-shabdabodha.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <article className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200">
        {isEditingHeader ? (
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Sentence ID
              </label>
              <input
                type="text"
                value={sentence.sentenceId}
                onChange={(e) => updateField('sentenceId', e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono-notation bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-700"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Sanskrit Sentence
              </label>
              <input
                type="text"
                value={sentence.sanskritText}
                onChange={(e) => updateField('sanskritText', e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm font-sanskrit bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-700"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Vākya Head (मुख्य-विशेष्यता)
              </label>
              <input
                type="text"
                value={sentence.sentenceHead || ''}
                onChange={(e) => updateField('sentenceHead', e.target.value)}
                placeholder="e.g. गमन-मुख्य-विशेष्यता"
                className="w-full px-2.5 py-1.5 text-xs font-sanskrit bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-700"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                English Translation
              </label>
              <input
                type="text"
                value={sentence.englishTranslation}
                onChange={(e) => updateField('englishTranslation', e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-baseline gap-2.5 flex-1">
            <span className="font-mono-notation text-xs font-semibold text-blue-800 tabular-nums shrink-0">
              {sentence.sentenceId || `S${index + 1}`}
            </span>
            <h4 className="font-sanskrit text-lg font-medium text-slate-900">
              {sentence.sanskritText}
            </h4>
            {sentence.sentenceHead && (
              <span className="font-sanskrit text-xs text-slate-700 shrink-0">
                · {sentence.sentenceHead}
              </span>
            )}
            {sentence.englishTranslation && (
              <span className="text-sm text-slate-600 sm:ml-auto">
                {sentence.englishTranslation}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {!isEditingAll && (
            <button
              type="button"
              onClick={() => setEditHeader((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                editHeader
                  ? 'bg-blue-800 text-white border-blue-800'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
              title="Edit sentence header and head"
            >
              {editHeader ? <Check className="w-3 h-3" /> : <Pencil className="w-3 h-3" />}
              <span>{editHeader ? 'Done' : 'Edit Header'}</span>
            </button>
          )}
          {!globalEditMode && (
            <button
              type="button"
              onClick={() => {
                setLocalEdit((v) => !v);
                setEditHeader(false);
                setEditParsing(false);
                setEditWords(false);
                setEditSentenceSb(false);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                localEdit
                  ? 'bg-blue-800 text-white border-blue-800'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {localEdit ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Done All</span>
                </>
              ) : (
                <>
                  <Pencil className="w-3 h-3" />
                  <span>Edit All {sentence.sentenceId}</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadSentence}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap"
            title={`Download ${sentence.sentenceId} corrected Markdown`}
          >
            <Download className="w-3 h-3" />
            <span>Download</span>
          </button>
          {isEditingAll && canDelete && onDelete && (
            <button
              type="button"
              onClick={onDelete}
              title={`Remove ${sentence.sentenceId}`}
              className="p-1.5 text-red-700 hover:bg-red-50 border border-slate-200 rounded"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Morphological, Karaka & Dependency Parsing */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-700">
            Morphological, Kāraka &amp; Dependency Parsing
          </div>
          {!isEditingAll && (
            <button
              type="button"
              onClick={() => setEditParsing((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                editParsing
                  ? 'bg-blue-800 text-white border-blue-800'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {editParsing ? <Check className="w-3 h-3" /> : <Pencil className="w-3 h-3" />}
              <span>{editParsing ? 'Done' : 'Edit Parsing'}</span>
            </button>
          )}
        </div>

        {(isEditingParsing ||
          sentence.morphologicalAnalysis ||
          sentence.karakaMapping ||
          sentence.dependencyStructure) ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded p-3 space-y-1">
              <div className="font-semibold text-slate-700">Morphological Analysis</div>
              {isEditingParsing ? (
                <textarea
                  rows={3}
                  value={sentence.morphologicalAnalysis || ''}
                  onChange={(e) => updateField('morphologicalAnalysis', e.target.value)}
                  placeholder="Word-by-word base form, vibhakti, lakāra..."
                  className="w-full p-2 text-xs font-sanskrit bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-700"
                />
              ) : (
                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed font-sanskrit">
                  {sentence.morphologicalAnalysis || '—'}
                </p>
              )}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded p-3 space-y-1">
              <div className="font-semibold text-slate-700">Kāraka Mapping</div>
              {isEditingParsing ? (
                <textarea
                  rows={3}
                  value={sentence.karakaMapping || ''}
                  onChange={(e) => updateField('karakaMapping', e.target.value)}
                  placeholder="कर्तृ, कर्म, करण, अधिकरण..."
                  className="w-full p-2 text-xs font-sanskrit bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-700"
                />
              ) : (
                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed font-sanskrit">
                  {sentence.karakaMapping || '—'}
                </p>
              )}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded p-3 space-y-1">
              <div className="font-semibold text-slate-700">Dependency Structure</div>
              {isEditingParsing ? (
                <textarea
                  rows={3}
                  value={sentence.dependencyStructure || ''}
                  onChange={(e) => updateField('dependencyStructure', e.target.value)}
                  placeholder="Head-modifier dependencies..."
                  className="w-full p-2 text-xs font-sanskrit bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-700"
                />
              ) : (
                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed font-sanskrit">
                  {sentence.dependencyStructure || '—'}
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            No parsing breakdown generated. Click &ldquo;Edit Parsing&rdquo; to add details.
          </p>
        )}
      </div>

      {/* Word Constituents (sb_words / Pada ()) */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-700">
            Pada Level Constituents (P = ( ) · निष्ठ-प्रकारता / निष्ठ-विशेष्यता)
          </div>
          <div className="flex items-center gap-2">
            {isEditingWords && (
              <button
                type="button"
                onClick={addWord}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-800 bg-white border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                <span>Add Word</span>
              </button>
            )}
            {!isEditingAll && (
              <button
                type="button"
                onClick={() => setEditWords((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                  editWords
                    ? 'bg-blue-800 text-white border-blue-800'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {editWords ? <Check className="w-3 h-3" /> : <Pencil className="w-3 h-3" />}
                <span>{editWords ? 'Done' : 'Edit Words'}</span>
              </button>
            )}
          </div>
        </div>

        {(isEditingWords || sentence.sbWords.length > 0) && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-medium">
                  <th className="py-2 pr-3 whitespace-nowrap">ID</th>
                  <th className="py-2 pr-3 whitespace-nowrap">Constituents (R + T)</th>
                  {isEditingWords && <th className="py-2 pr-3 whitespace-nowrap">Role</th>}
                  <th className="py-2 pr-3">Pada Mapping (Sanskrit WM)</th>
                  <th className="py-2">English Meaning</th>
                  {isEditingWords && <th className="py-2 pl-2" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sentence.sbWords.map((word, wIdx) => (
                  <tr key={`${sentence.sentenceId}-${wIdx}`} className="align-top">
                    <td className="py-2 pr-3 font-mono-notation text-slate-500 tabular-nums whitespace-nowrap">
                      {isEditingWords ? (
                        <input
                          type="text"
                          value={word.wordId}
                          onChange={(e) => updateWord(wIdx, { wordId: e.target.value })}
                          className="w-14 px-1.5 py-1 bg-slate-50 border border-slate-200 rounded font-mono-notation"
                        />
                      ) : (
                        word.wordId
                      )}
                    </td>
                    <td className="py-2 pr-3 font-sanskrit font-medium text-slate-900">
                      {isEditingWords ? (
                        <input
                          type="text"
                          value={word.constituents}
                          onChange={(e) =>
                            updateWord(wIdx, { constituents: e.target.value })
                          }
                          className="w-36 px-2 py-1 bg-slate-50 border border-slate-200 rounded font-sanskrit"
                        />
                      ) : (
                        <div>
                          <div>{word.constituents}</div>
                          {word.grammaticalRole && (
                            <div className="text-[11px] text-slate-500 font-normal">
                              {word.grammaticalRole}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    {isEditingWords && (
                      <td className="py-2 pr-3">
                        <input
                          type="text"
                          value={word.grammaticalRole || ''}
                          onChange={(e) =>
                            updateWord(wIdx, { grammaticalRole: e.target.value })
                          }
                          placeholder="कर्ता / कर्म"
                          className="w-24 px-2 py-1 bg-slate-50 border border-slate-200 rounded font-sanskrit"
                        />
                      </td>
                    )}
                    <td className="py-2 pr-3 font-mono-notation text-slate-800 leading-relaxed">
                      {isEditingWords ? (
                        <textarea
                          rows={2}
                          value={word.sanskritMeaning}
                          onChange={(e) =>
                            updateWord(wIdx, { sanskritMeaning: e.target.value })
                          }
                          className="w-full min-w-[220px] px-2 py-1 bg-slate-50 border border-slate-200 rounded font-mono-notation text-xs"
                        />
                      ) : (
                        word.sanskritMeaning
                      )}
                    </td>
                    <td className="py-2 text-slate-600 leading-relaxed">
                      {isEditingWords ? (
                        <textarea
                          rows={2}
                          value={word.englishMeaning}
                          onChange={(e) =>
                            updateWord(wIdx, { englishMeaning: e.target.value })
                          }
                          className="w-full min-w-[160px] px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs"
                        />
                      ) : (
                        word.englishMeaning
                      )}
                    </td>
                    {isEditingWords && (
                      <td className="py-2 pl-2">
                        <button
                          type="button"
                          onClick={() => removeWord(wIdx)}
                          title="Remove word"
                          className="p-1 text-red-700 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Sentence-Level Mapping (Vākya {} / sb_sentence) & Explanation */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-700">
            Vākya {'{}'} · sb_sentence &amp; Explanation
          </div>
          {!isEditingAll && (
            <button
              type="button"
              onClick={() => setEditSentenceSb((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                editSentenceSb
                  ? 'bg-blue-800 text-white border-blue-800'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {editSentenceSb ? <Check className="w-3 h-3" /> : <Pencil className="w-3 h-3" />}
              <span>{editSentenceSb ? 'Done' : 'Edit sb_sentence'}</span>
            </button>
          )}
        </div>

        {isEditingSb ? (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Vākya {'{}'} sb_sentence (मुख्य-विशेष्यता)
              </label>
              <textarea
                rows={3}
                value={sentence.sbSentence}
                onChange={(e) => updateField('sbSentence', e.target.value)}
                className="w-full p-2.5 text-xs font-mono-notation bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-700"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sentence Meaning in English
                </label>
                <textarea
                  rows={2}
                  value={sentence.sentenceMeaningEnglish}
                  onChange={(e) => updateField('sentenceMeaningEnglish', e.target.value)}
                  className="w-full p-2 text-xs bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Structural Explanation
                </label>
                <textarea
                  rows={2}
                  value={sentence.explanation || ''}
                  onChange={(e) => updateField('explanation', e.target.value)}
                  className="w-full p-2 text-xs bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>
          </div>
        ) : (
          <>
            {sentence.sbSentence && (
              <BracketTreeViewer
                expression={sentence.sbSentence}
                title={`Vākya { } · sb_sentence (${sentence.sentenceId})`}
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

            {sentence.explanation && (
              <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded p-3">
                <span className="font-semibold text-slate-800">Explanation: </span>
                {sentence.explanation}
              </p>
            )}
          </>
        )}
      </div>
    </article>
  );
}
