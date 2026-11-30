import { Fragment, useCallback, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, Loader2, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

// Expandable financial statement table (income statement, balance sheet). Rows arrive as a tree; nodes with a `drill`
// token load their children on first expand. Amounts in USD (K or M), negatives in parentheses, subtotals bold,
// variance columns coloured favourable / unfavourable. CSV export writes the rows currently visible.
export interface StatementColumn { key: string; label: string; kind: 'amt' | 'var' | 'varpct' | 'pct' | 'num' | 'price' | 'days'; fav?: boolean; available?: boolean }
export interface StatementRow {
  id: string; label: string; level?: number; type: string; values: Record<string, number | null>;
  drill?: string; children?: StatementRow[]; note?: string;
  /** Status chip next to the label (e.g. TIES / BREAK); tone colours it. */
  badge?: string; tone?: 'good' | 'bad';
}
type Unit = 'K' | 'M';

export function fmtAmount(v: number | null | undefined, unit: Unit): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  const d = unit === 'M' ? 1e6 : 1e3;
  const s = Math.abs(v / d).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (s === '0.0') return '0.0';
  return v < 0 ? `(${s})` : s;
}
const fmtPct = (v: number | null | undefined) => (v === null || v === undefined || Number.isNaN(v) ? '—' : `${v < 0 ? '(' : ''}${Math.abs(v).toFixed(1)}%${v < 0 ? ')' : ''}`);

function cell(c: StatementColumn, v: number | null | undefined, unit: Unit) {
  if (c.kind === 'varpct' || c.kind === 'pct') return fmtPct(v);
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (c.kind === 'num') return v.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (c.kind === 'price') return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (c.kind === 'days') return `${v.toFixed(0)} d`;
  return fmtAmount(v, unit);
}

interface Props {
  columns: StatementColumn[];
  /** Label for the unit toggle, e.g. 'USD' or 'LC'. */
  currency?: string;
  rows: StatementRow[];
  /** Loads the children of a node with a drill token. */
  loadChildren: (row: StatementRow) => Promise<StatementRow[]>;
  title?: string;
  csvName?: string;
  /** Initially expanded node ids. */
  defaultExpanded?: string[];
}

export default function StatementTable({ columns, rows, loadChildren, csvName = 'statement', defaultExpanded = [], currency = 'USD' }: Props) {
  const [unit, setUnit] = useState<Unit>('M');
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(defaultExpanded));
  const [loaded, setLoaded] = useState<Record<string, StatementRow[]>>({});
  const [loading, setLoading] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const kids = useCallback((r: StatementRow) => r.children ?? loaded[r.id], [loaded]);
  const expandable = (r: StatementRow) => Boolean(r.children?.length || r.drill);

  const toggle = async (r: StatementRow) => {
    if (!expandable(r)) return;
    const next = new Set(expanded);
    if (next.has(r.id)) { next.delete(r.id); setExpanded(next); return; }
    next.add(r.id); setExpanded(next);
    if (!r.children && !loaded[r.id] && r.drill) {
      setLoading((s) => new Set(s).add(r.id));
      try {
        const c = await loadChildren(r);
        setLoaded((m) => ({ ...m, [r.id]: c }));
      } catch (e) { setError((e as Error).message); next.delete(r.id); setExpanded(new Set(next)); }
      finally { setLoading((s) => { const n = new Set(s); n.delete(r.id); return n; }); }
    }
  };

  // Expand all: every node whose children are already in hand (sections, groups, FS lines and GL accounts' loaded levels).
  const expandAll = () => {
    const ids = new Set<string>();
    const walk = (rs: StatementRow[]) => rs.forEach((r) => { const k = kids(r); if (k?.length) { ids.add(r.id); walk(k); } });
    walk(rows);
    setExpanded(ids);
  };

  const visible = useMemo(() => {
    const out: { row: StatementRow; depth: number }[] = [];
    const walk = (rs: StatementRow[], depth: number) => rs.forEach((r) => {
      out.push({ row: r, depth });
      const k = kids(r);
      if (expanded.has(r.id) && k) walk(k, depth + 1);
    });
    walk(rows, 0);
    return out;
  }, [rows, expanded, kids]);

  const exportCsv = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const head = ['Line', 'Level', 'Status', ...columns.map((c) => `${c.label}${c.kind === 'pct' || c.kind === 'varpct' ? ' (%)' : ''}`)];
    const lines = visible.map(({ row, depth }) => [esc(`${'  '.repeat(depth)}${row.label}`), String(depth), esc(row.badge ?? (row.type === 'memo' ? 'MEMO' : '')),
      ...columns.map((c) => { const v = row.values[c.key]; return v === null || v === undefined ? '' : String(Math.round(v * 100) / 100); })].join(','));
    const blob = new Blob([[head.map(esc).join(','), ...lines].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${csvName}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };

  const strong = (t: string) => ['section', 'subtotal', 'total', 'check'].includes(t);
  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow-md">
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-4 py-2 text-xs">
        <button onClick={expandAll} className="flex items-center gap-1 rounded border border-gray-200 px-2 py-1 hover:bg-gray-50"><Plus className="h-3 w-3" />Expand all</button>
        <button onClick={() => setExpanded(new Set())} className="flex items-center gap-1 rounded border border-gray-200 px-2 py-1 hover:bg-gray-50"><Minus className="h-3 w-3" />Collapse all</button>
        <div className="ml-2 flex overflow-hidden rounded border border-gray-200">
          {(['K', 'M'] as Unit[]).map((u) => (
            <button key={u} onClick={() => setUnit(u)} className={cn('px-2 py-1', unit === u ? 'bg-sf-primary text-white' : 'hover:bg-gray-50')}>{currency} {u}</button>
          ))}
        </div>
        <button onClick={exportCsv} className="ml-auto flex items-center gap-1 rounded border border-gray-200 px-2 py-1 hover:bg-gray-50"><Download className="h-3 w-3" />CSV (visible rows)</button>
      </div>
      {error && <div className="px-4 py-2 text-xs text-red-600">{error}</div>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-xs text-gray-600">
              <th className="sticky left-0 bg-gray-50 px-4 py-2 text-left font-semibold">Line</th>
              {columns.map((c) => <th key={c.key} className="whitespace-nowrap px-3 py-2 text-right font-semibold">{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {visible.map(({ row, depth }) => {
              const open = expanded.has(row.id);
              const isLoading = loading.has(row.id);
              const bold = strong(row.type);
              return (
                <Fragment key={row.id}>
                  <tr onClick={() => toggle(row)}
                    className={cn('border-b border-gray-50', expandable(row) && 'cursor-pointer hover:bg-sky-50/50',
                      row.type === 'total' && 'border-t-2 border-gray-300 bg-gray-50', row.type === 'subtotal' && 'bg-gray-50/60',
                      row.type === 'elim' && 'italic text-violet-700', row.type === 'memo' && 'italic text-amber-700', row.type === 'check' && 'bg-emerald-50')}>
                    <td className={cn('sticky left-0 bg-inherit py-1.5 pr-3', bold && 'font-semibold')} style={{ paddingLeft: 12 + depth * 18 }} title={row.note}>
                      <span className="inline-flex items-center gap-1">
                        {expandable(row) ? (isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin text-gray-400" />
                          : open ? <ChevronDown className="h-3.5 w-3.5 text-gray-500" /> : <ChevronRight className="h-3.5 w-3.5 text-gray-500" />)
                          : <span className="inline-block w-3.5" />}
                        {row.label}
                        {row.badge && (
                          <span className={cn('ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold not-italic',
                            row.tone === 'bad' ? 'bg-red-100 text-red-700' : row.tone === 'good' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600')}>{row.badge}</span>
                        )}
                      </span>
                    </td>
                    {columns.map((c) => {
                      const v = row.values[c.key];
                      const fav = c.fav && (c.kind === 'var' || c.kind === 'varpct') && v !== null && v !== undefined && Math.abs(v) > 1e-9;
                      return (
                        <td key={c.key} className={cn('whitespace-nowrap px-3 py-1.5 text-right tabular-nums', bold && 'font-semibold',
                          fav && (Number(v) > 0 ? 'text-emerald-700' : 'text-red-600'), c.kind === 'pct' && 'text-gray-500',
                          row.type === 'check' && Math.abs(Number(v ?? 0)) >= 1 && 'text-red-600')}>
                          {cell(c, v, unit)}
                        </td>
                      );
                    })}
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
