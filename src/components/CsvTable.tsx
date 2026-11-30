import { Download } from 'lucide-react';
import { fmt } from '@/pages/FinancePage';
import { cn } from '@/lib/utils';

// Plain table with CSV export (all rows, not just the visible page). Columns use the page-spec formats (usd, num, pct, date, text).
export interface CsvColumn { key: string; label: string; fmt?: string }
export function downloadCsv(name: string, columns: CsvColumn[], rows: any[]) {
  const esc = (v: unknown) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const body = [columns.map((c) => esc(c.label)).join(','), ...rows.map((r) => columns.map((c) => esc(r[c.key])).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv' })); a.download = `${name}.csv`; a.click(); URL.revokeObjectURL(a.href);
}

export default function CsvTable({ title, columns, rows, csvName, onRowClick, rowTone, max = 200 }: {
  title?: string; columns: CsvColumn[]; rows: any[]; csvName: string; onRowClick?: (r: any) => void; rowTone?: (r: any) => 'bad' | undefined; max?: number;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow-md">
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2">
        <h3 className="text-sm font-semibold text-gray-800">{title} <span className="font-normal text-gray-400">({rows.length})</span></h3>
        <button onClick={() => downloadCsv(csvName, columns, rows)} className="flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50">
          <Download className="h-3 w-3" /> CSV
        </button>
      </div>
      {rows.length === 0 ? <p className="px-4 py-3 text-sm text-gray-500">None.</p> : (
        <div className="max-h-[520px] overflow-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-gray-50"><tr>{columns.map((c) => <th key={c.key} className="whitespace-nowrap px-3 py-1.5 text-left font-semibold text-gray-600">{c.label}</th>)}</tr></thead>
            <tbody>
              {rows.slice(0, max).map((r, i) => (
                <tr key={i} onClick={onRowClick ? () => onRowClick(r) : undefined}
                  className={cn('border-t border-gray-50', onRowClick && 'cursor-pointer hover:bg-sky-50', rowTone?.(r) === 'bad' && 'bg-red-50 text-red-800')}>
                  {columns.map((c) => <td key={c.key} className={cn('px-3 py-1', c.fmt && c.fmt !== 'text' && c.fmt !== 'date' ? 'text-right tabular-nums' : '')}>
                    {c.fmt ? fmt(c.fmt, r[c.key]) : (r[c.key] ?? '—')}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
