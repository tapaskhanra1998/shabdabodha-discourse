import { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  Play,
  Search,
  Square,
} from 'lucide-react';
import { DISCOURSE_PRESETS } from '../data/promptDataset';
import type {
  ReferenceDatasetEntry,
  ReferenceDatasetResponse,
} from '../types/shabdabodha';

interface ReferenceCorpusBrowserProps {
  onLoadInAnalyzer: (sentences: string) => void;
}

export function ReferenceCorpusBrowser({
  onLoadInAnalyzer,
}: ReferenceCorpusBrowserProps) {
  const [data, setData] = useState<ReferenceDatasetResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [selectedEntryIds, setSelectedEntryIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/reference-dataset')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Failed to load reference dataset (${res.status})`);
        }
        return (await res.json()) as ReferenceDatasetResponse;
      })
      .then((payload) => {
        if (active) {
          setData(payload);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load reference dataset.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredEntries = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.entries.filter((entry) => {
      if (selectedCategory && entry.categoryLabel !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        entry.id.toLowerCase().includes(q) ||
        entry.sanskritSentence.toLowerCase().includes(q) ||
        entry.englishTranslation.toLowerCase().includes(q) ||
        entry.sentenceMapping.toLowerCase().includes(q) ||
        entry.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [data, searchQuery, selectedCategory]);

  const selectedEntries: ReferenceDatasetEntry[] = useMemo(() => {
    if (!data) return [];
    const map = new Map(data.entries.map((e) => [e.id, e]));
    return selectedEntryIds
      .map((id) => map.get(id))
      .filter((e): e is ReferenceDatasetEntry => Boolean(e));
  }, [data, selectedEntryIds]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelected = (id: string) => {
    setSelectedEntryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCombineSelected = () => {
    if (selectedEntries.length === 0) return;
    const combined = selectedEntries.map((e) => e.sanskritSentence).join('\n');
    onLoadInAnalyzer(combined);
  };

  return (
    <div className="space-y-8">
      {/* Curated Discourse Presets */}
      <section className="space-y-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Reference Corpus &amp; Discourse Builder
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Load a curated multi-sentence discourse sequence, or select any two or more
            entries from the Śābdabodha sentence reference dataset below to
            synthesize a new discourse-level cognition.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DISCOURSE_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="text-xs text-slate-500">{preset.subtitle}</div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  {preset.title}
                </h2>
                <pre className="p-3 bg-slate-50 border border-slate-200 rounded text-sm font-sanskrit text-slate-900 whitespace-pre-wrap leading-relaxed">
                  {preset.sentences}
                </pre>
                <p className="text-xs text-slate-600 leading-relaxed">{preset.notes}</p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onLoadInAnalyzer(preset.sentences)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-800 rounded-md hover:bg-blue-900 transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Load in Analyzer</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Reference Dataset Explorer */}
      <section className="space-y-4 pt-6 border-t border-slate-200">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Sentence Reference Dataset
              {data?.totalCount ? ` (${data.totalCount} Entries)` : ''}
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Annotated WM, SM, morphological parsing, and structural explanations used as
              dynamic reference context during generation.
            </p>
          </div>

          {selectedEntries.length > 0 && (
            <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-md px-3 py-2">
              <Layers className="w-4 h-4 text-blue-800 shrink-0" />
              <span className="text-xs font-medium text-blue-950 tabular-nums">
                {selectedEntries.length} selected
              </span>
              <button
                type="button"
                onClick={handleCombineSelected}
                className="px-3 py-1 text-xs font-medium text-white bg-blue-800 rounded hover:bg-blue-900 transition-colors whitespace-nowrap"
              >
                Combine into Discourse Analyzer
              </button>
              <button
                type="button"
                onClick={() => setSelectedEntryIds([])}
                className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Search & Filter Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-7 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Sanskrit sentence, ID (e.g. 107.1), English translation, or SM notation..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>
          <div className="md:col-span-5">
            <select
              aria-label="Filter by grammatical category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            >
              <option value="">
                All Categories ({data?.totalCount ?? 0} sentences)
              </option>
              {data?.categories.map((cat) => (
                <option key={cat.label} value={cat.label}>
                  {cat.label} ({cat.count})
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading && (
          <div className="bg-white border border-slate-200 rounded-lg p-8 flex items-center gap-3 text-sm text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-blue-800" />
            <span>Parsing sentence reference corpus...</span>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-900">
            {error}
          </div>
        )}

        {!loading && !error && (
          <div className="space-y-3">
            <div className="text-xs text-slate-500 tabular-nums">
              Showing {filteredEntries.length} of {data?.totalCount ?? 0} reference entries
            </div>

            {filteredEntries.map((entry) => {
              const isExpanded = expandedIds.has(entry.id);
              const isSelected = selectedEntryIds.includes(entry.id);
              return (
                <article
                  key={entry.id}
                  className={`bg-white border rounded-lg transition-colors ${
                    isSelected ? 'border-blue-700 bg-blue-50/20' : 'border-slate-200'
                  }`}
                >
                  <div className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleSelected(entry.id)}
                        title="Select sentence to combine into discourse"
                        className="mt-0.5 text-slate-500 hover:text-blue-800 shrink-0"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-blue-800" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <span className="font-mono-notation text-xs font-semibold text-blue-800 tabular-nums">
                            {entry.id}
                          </span>
                          <span className="text-xs text-slate-500">
                            {entry.categoryLabel}
                          </span>
                        </div>
                        <h3 className="font-sanskrit text-base font-medium text-slate-900">
                          {entry.sanskritSentence}
                        </h3>
                        {entry.englishTranslation && (
                          <p className="text-xs text-slate-600">
                            {entry.englishTranslation}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onLoadInAnalyzer(entry.sanskritSentence)}
                        className="px-2.5 py-1.5 text-xs font-medium text-blue-800 bg-white border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap"
                      >
                        Analyze Solo
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleExpanded(entry.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap"
                      >
                        <span>{isExpanded ? 'Hide Annotation' : 'View WM & SM'}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-3 border-t border-slate-200 space-y-4 bg-slate-50/50">
                      {entry.wordMappings.length > 0 && (
                        <div>
                          <div className="text-xs font-semibold text-slate-700 mb-2">
                            Word-Level Mapping (WM)
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {entry.wordMappings.map((wm, idx) => (
                              <div
                                key={`${entry.id}-wm-${idx}`}
                                className="bg-white border border-slate-200 rounded p-2.5 text-xs space-y-1"
                              >
                                <div className="font-sanskrit font-semibold text-slate-900">
                                  {wm.word}
                                </div>
                                <div className="font-mono-notation text-slate-800 break-words">
                                  {wm.mapping}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {entry.sentenceMapping && (
                        <div>
                          <div className="text-xs font-semibold text-slate-700 mb-1.5">
                            Sentence-Level Mapping (SM)
                          </div>
                          <div className="p-3 bg-white border border-slate-200 rounded font-mono-notation text-xs text-slate-900 break-words leading-relaxed">
                            {entry.sentenceMapping}
                          </div>
                        </div>
                      )}

                      {entry.explanationText && (
                        <div>
                          <div className="text-xs font-semibold text-slate-700 mb-1">
                            Structural Explanation
                          </div>
                          <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed bg-white border border-slate-200 rounded p-3">
                            {entry.explanationText}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
