import { useMemo, useState } from 'react';
import { Columns2, Rows3 } from 'lucide-react';
import { cn } from './utils';

export interface DiffViewerProps {
  original: string;
  revised: string;
  originalLabel?: string;
  revisedLabel?: string;
  defaultMode?: 'unified' | 'split';
  className?: string;
}

interface DiffLine {
  type: 'equal' | 'added' | 'removed';
  text: string;
  oldLine: number | null;
  newLine: number | null;
}

/**
 * Computes a line-level LCS diff between two strings.
 */
function computeLineDiff(original: string, revised: string): DiffLine[] {
  const a = original.split('\n');
  const b = revised.split('\n');
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let oldNum = 1;
  let newNum = 1;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'equal', text: a[i], oldLine: oldNum++, newLine: newNum++ });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'removed', text: a[i], oldLine: oldNum++, newLine: null });
      i++;
    } else {
      result.push({ type: 'added', text: b[j], oldLine: null, newLine: newNum++ });
      j++;
    }
  }

  while (i < m) {
    result.push({ type: 'removed', text: a[i], oldLine: oldNum++, newLine: null });
    i++;
  }
  while (j < n) {
    result.push({ type: 'added', text: b[j], oldLine: null, newLine: newNum++ });
    j++;
  }

  return result;
}

/**
 * Developer-grade text diff viewer with unified (line-by-line) and split (side-by-side) modes.
 */
export function DiffViewer({
  original,
  revised,
  originalLabel = 'Original',
  revisedLabel = 'Revised',
  defaultMode = 'unified',
  className,
}: DiffViewerProps) {
  const [mode, setMode] = useState<'unified' | 'split'>(defaultMode);

  const lines = useMemo(() => computeLineDiff(original, revised), [original, revised]);

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const line of lines) {
      if (line.type === 'added') added++;
      if (line.type === 'removed') removed++;
    }
    return { added, removed };
  }, [lines]);

  const splitRows = useMemo(() => {
    const rows: Array<{ left: DiffLine | null; right: DiffLine | null }> = [];
    let idx = 0;
    while (idx < lines.length) {
      const current = lines[idx];
      if (current.type === 'equal') {
        rows.push({ left: current, right: current });
        idx++;
      } else if (current.type === 'removed') {
        const next = lines[idx + 1];
        if (next && next.type === 'added') {
          rows.push({ left: current, right: next });
          idx += 2;
        } else {
          rows.push({ left: current, right: null });
          idx++;
        }
      } else {
        rows.push({ left: null, right: current });
        idx++;
      }
    }
    return rows;
  }, [lines]);

  return (
    <div
      className={cn(
        'rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 py-2">
        <div className="flex items-center gap-2 text-xs min-w-0">
          <span className="font-medium text-[var(--text-secondary)] truncate">
            {originalLabel}
          </span>
          <span className="text-[var(--text-muted)]">→</span>
          <span className="font-medium text-[var(--text-primary)] truncate">
            {revisedLabel}
          </span>
          <span className="ml-1 font-mono text-[11px] tabular-nums text-[var(--status-success)]">
            +{stats.added}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-[var(--status-danger)]">
            -{stats.removed}
          </span>
        </div>

        <div className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setMode('unified')}
            aria-pressed={mode === 'unified'}
            className={cn(
              'inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer',
              mode === 'unified'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
            )}
          >
            <Rows3 className="h-3 w-3" />
            <span>Unified</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('split')}
            aria-pressed={mode === 'split'}
            className={cn(
              'inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer',
              mode === 'split'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
            )}
          >
            <Columns2 className="h-3 w-3" />
            <span>Split</span>
          </button>
        </div>
      </div>

      {mode === 'unified' ? (
        <div className="overflow-x-auto font-mono text-xs leading-5">
          {lines.map((line, index) => (
            <div
              key={index}
              className={cn(
                'flex items-stretch px-2',
                line.type === 'added' && 'bg-[var(--status-success)]/10',
                line.type === 'removed' && 'bg-[var(--status-danger)]/10',
              )}
            >
              <span className="w-8 shrink-0 select-none pr-2 text-right text-[11px] text-[var(--text-muted)] tabular-nums">
                {line.oldLine ?? ''}
              </span>
              <span className="w-8 shrink-0 select-none pr-2 text-right text-[11px] text-[var(--text-muted)] tabular-nums">
                {line.newLine ?? ''}
              </span>
              <span
                className={cn(
                  'w-4 shrink-0 select-none text-center font-semibold',
                  line.type === 'added' && 'text-[var(--status-success)]',
                  line.type === 'removed' && 'text-[var(--status-danger)]',
                  line.type === 'equal' && 'text-[var(--text-muted)]',
                )}
              >
                {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
              </span>
              <span className="whitespace-pre-wrap break-words py-0.5 text-[var(--text-primary)]">
                {line.text || ' '}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 divide-x divide-[var(--border-subtle)] overflow-x-auto font-mono text-xs leading-5">
          <div>
            {splitRows.map((row, idx) => (
              <div
                key={idx}
                className={cn(
                  'flex px-2 min-h-[22px]',
                  row.left?.type === 'removed' && 'bg-[var(--status-danger)]/10',
                  !row.left && 'bg-[var(--bg-elevated)]/30',
                )}
              >
                <span className="w-8 shrink-0 select-none pr-2 text-right text-[11px] text-[var(--text-muted)] tabular-nums">
                  {row.left?.oldLine ?? ''}
                </span>
                <span className="whitespace-pre-wrap break-words py-0.5 text-[var(--text-primary)]">
                  {row.left ? row.left.text || ' ' : ''}
                </span>
              </div>
            ))}
          </div>
          <div>
            {splitRows.map((row, idx) => (
              <div
                key={idx}
                className={cn(
                  'flex px-2 min-h-[22px]',
                  row.right?.type === 'added' && 'bg-[var(--status-success)]/10',
                  !row.right && 'bg-[var(--bg-elevated)]/30',
                )}
              >
                <span className="w-8 shrink-0 select-none pr-2 text-right text-[11px] text-[var(--text-muted)] tabular-nums">
                  {row.right?.newLine ?? ''}
                </span>
                <span className="whitespace-pre-wrap break-words py-0.5 text-[var(--text-primary)]">
                  {row.right ? row.right.text || ' ' : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
