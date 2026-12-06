import { useMemo, useState } from 'react';
import { Check, Copy, GitBranch, AlignLeft } from 'lucide-react';
import { analyzeTagHierarchy } from '../utils/tagHierarchy';

interface BracketTreeViewerProps {
  expression: string;
  title?: string;
  showTagSummary?: boolean;
}

interface FormattedLine {
  depth: number;
  text: string;
  level: 'mahavakya' | 'vakya' | 'pada' | 'connector';
}

function formatBracketExpression(raw: string): FormattedLine[] {
  const input = raw.trim();
  if (!input) return [];

  const lines: FormattedLine[] = [];
  let depth = 0;
  let buffer = '';
  let currentLevel: FormattedLine['level'] = 'pada';

  const detectLevel = (text: string): FormattedLine['level'] => {
    if (
      /^\+?\s*\((समुच्चय|प्रयोजन|आनन्तर्य|कारण|हेतु|कार्यकारण|आवश्यकतापरिणाम|विरोध|विकल्प)/.test(
        text
      ) ||
      /प्र-प्र-मुख्य-?विशेष्यता|प्र-मुख्य-?विशेष्यता/.test(text)
    ) {
      return 'connector';
    }
    if (text.startsWith('[') || text.includes('प्र-मुख्य-विशेष्यता')) return 'mahavakya';
    if (text.startsWith('{') || text.includes('मुख्य-विशेष्यता')) return 'vakya';
    return 'pada';
  };

  const flush = () => {
    const trimmed = buffer.trim();
    if (trimmed) {
      lines.push({
        depth,
        text: trimmed,
        level: detectLevel(trimmed) || currentLevel,
      });
    }
    buffer = '';
  };

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '[' || ch === '{' || ch === '(') {
      flush();
      buffer += ch;
      currentLevel = ch === '[' ? 'mahavakya' : ch === '{' ? 'vakya' : 'pada';
      depth += 1;
    } else if (ch === ']' || ch === '}' || ch === ')') {
      buffer += ch;
      const rest = input.slice(i + 1);
      const suffixMatch = rest.match(
        /^(-(?:प्र-प्र-मुख्य-?विशेष्यता|प्र-मुख्य-?विशेष्यता|मुख्य-?विशेष्यता|(?:निष्ठ-?)?(?:प्रकारता-?निरूपित|विशेष्यता|प्रकारता)))+/
      );
      if (suffixMatch) {
        buffer += suffixMatch[0];
        i += suffixMatch[0].length;
      }
      flush();
      depth = Math.max(0, depth - 1);
    } else {
      buffer += ch;
    }
  }
  flush();

  return lines;
}

export function BracketTreeViewer({
  expression,
  title,
  showTagSummary = false,
}: BracketTreeViewerProps) {
  const [viewMode, setViewMode] = useState<'one-line' | 'tree'>('one-line');
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => formatBracketExpression(expression), [expression]);
  const tagStats = useMemo(() => analyzeTagHierarchy(expression), [expression]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(expression);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted frame
    }
  };

  return (
    <div className="border border-slate-200 rounded-lg bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/70 rounded-t-lg">
        <div className="text-xs font-medium text-slate-700">
          {title || 'Canonical Expression'}
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('one-line')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'one-line'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <AlignLeft className="w-3.5 h-3.5" />
              <span>One-Line</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tree')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'tree'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Hierarchy</span>
            </button>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {showTagSummary && (
        <div className="px-4 py-2 border-b border-slate-200 bg-slate-50/40 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-slate-600">
          <span>
            <span className="font-sanskrit font-semibold text-blue-900">
              प्र-मुख्य-विशेष्यता
            </span>{' '}
            <span className="font-mono-notation text-slate-500">([]):</span>{' '}
            <strong className="tabular-nums text-slate-900">
              {tagStats.praMukhyaVisheshyata}
            </strong>
          </span>
          <span>
            <span className="font-sanskrit font-semibold text-slate-900">
              मुख्य-विशेष्यता
            </span>{' '}
            <span className="font-mono-notation text-slate-500">({'{ }'} · Sentences):</span>{' '}
            <strong className="tabular-nums text-slate-900">
              {tagStats.mukhyaVisheshyata}
            </strong>
          </span>
          <span>
            <span className="font-sanskrit font-medium text-slate-800">
              निष्ठ-विशेष्यता
            </span>{' '}
            <span className="font-mono-notation text-slate-500">(()):</span>{' '}
            <strong className="tabular-nums text-slate-900">
              {tagStats.nishthaVisheshyata}
            </strong>
          </span>
          <span>
            <span className="font-sanskrit font-medium text-slate-800">
              निष्ठ-प्रकारता:
            </span>{' '}
            <strong className="tabular-nums text-slate-900">
              {tagStats.nishthaPrakarata}
            </strong>
          </span>
          {tagStats.praPraMukhyaVisheshyata > 0 && (
            <span>
              <span className="font-sanskrit font-semibold text-blue-900">
                प्र-प्र-मुख्य-विशेष्यता:
              </span>{' '}
              <strong className="tabular-nums text-slate-900">
                {tagStats.praPraMukhyaVisheshyata}
              </strong>
            </span>
          )}
        </div>
      )}

      {viewMode === 'one-line' ? (
        <div className="p-4 overflow-x-auto">
          <p className="font-mono-notation text-[13px] leading-relaxed text-slate-900 break-words">
            {expression}
          </p>
        </div>
      ) : (
        <div className="p-4 overflow-x-auto space-y-1">
          {lines.map((line, index) => (
            <div
              key={index}
              style={{ paddingLeft: `${Math.min(line.depth, 9) * 16}px` }}
              className={`font-mono-notation text-[12.5px] leading-relaxed py-0.5 ${
                line.level === 'connector' || line.level === 'mahavakya'
                  ? 'text-blue-800 font-medium'
                  : line.level === 'vakya'
                    ? 'text-slate-900 font-semibold'
                    : 'text-slate-700'
              }`}
            >
              <span className="text-slate-300 select-none mr-2">
                {line.depth > 0 ? '└' : '•'}
              </span>
              <span>{line.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
