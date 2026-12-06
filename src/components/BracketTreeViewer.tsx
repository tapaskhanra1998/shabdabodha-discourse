import { useMemo, useState } from 'react';
import { Check, Copy, GitBranch, AlignLeft } from 'lucide-react';

interface BracketTreeViewerProps {
  expression: string;
  title?: string;
}

interface FormattedLine {
  depth: number;
  text: string;
  isConnector: boolean;
}

function formatBracketExpression(raw: string): FormattedLine[] {
  const input = raw.trim();
  if (!input) return [];

  const lines: FormattedLine[] = [];
  let depth = 0;
  let buffer = '';

  const flush = () => {
    const trimmed = buffer.trim();
    if (trimmed) {
      const isConnector =
        /\((समुच्चय|प्रयोजन|आनन्तर्य|कारण|हेतु)\)/.test(trimmed) ||
        /^-\s*निष्ठप्रकारतानिरूपित/.test(trimmed);
      lines.push({ depth, text: trimmed, isConnector });
    }
    buffer = '';
  };

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '[' || ch === '(') {
      flush();
      buffer += ch;
      depth += 1;
    } else if (ch === ']' || ch === ')') {
      buffer += ch;
      // Include immediate trailing relation suffix like -निष्ठविशेष्यता if present
      const rest = input.slice(i + 1);
      const suffixMatch = rest.match(/^(-(?:निष्ठ)?(?:प्रकारतानिरूपित|विशेष्यता|प्रकारता)(?:-\((?:समुच्चय|प्रयोजन|आनन्तर्य|कारण|हेतु)\)-?)?)/);
      if (suffixMatch) {
        buffer += suffixMatch[1];
        i += suffixMatch[1].length;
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

export function BracketTreeViewer({ expression, title }: BracketTreeViewerProps) {
  const [viewMode, setViewMode] = useState<'one-line' | 'tree'>('one-line');
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => formatBracketExpression(expression), [expression]);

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
              style={{ paddingLeft: `${Math.min(line.depth, 8) * 16}px` }}
              className={`font-mono-notation text-[12.5px] leading-relaxed py-0.5 ${
                line.isConnector
                  ? 'text-blue-800 font-medium'
                  : 'text-slate-800'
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
