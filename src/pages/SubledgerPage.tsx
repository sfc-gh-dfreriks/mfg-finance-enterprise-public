import { useMemo, useState } from 'react';
import { usePageDeps } from '@/hooks/useFilters';
import { useQuery } from '@/hooks/useQuery';
import { fetchSubledger, fetchSubledgerDrill, fetchSubledgerMeta } from '@/lib/api';
import PageState from '@/components/PageState';
import StatementTable, { type StatementRow } from '@/components/StatementTable';
import { SpecView, fmt } from '@/pages/FinancePage';
import { cn } from '@/lib/utils';
import PartnerItems from '@/components/PartnerItems';

// Subledger accounting: tie-out of every subledger to its GL control accounts, then one tab per subledger with an expandable
// tree (lazy drill to open items, assets, materials, lease months, performance obligations) and the page-spec panels.
const TABS = [
  { id: 'tieout', label: 'Overview / Tie-out' }, { id: 'arap', label: 'AR & AP (aging, FBL5N / FBL1N)' }, { id: 'assets', label: 'Fixed assets' },
  { id: 'inventory', label: 'Inventory valuation' }, { id: 'leases', label: 'Leases (IFRS 16)' }, { id: 'revenue', label: 'Revenue (ASC 606)' },
];
const nf = (v: unknown, d = 2) => (v === null || v === undefined ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { id: string; label: string }[] }) {
  return (
    <label className="flex flex-col gap-0.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm font-normal normal-case text-gray-800">
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  );
}

function TieOutMatrix({ data }: { data: any }) {
  const [sel, setSel] = useState<any | null>(() => data.cells.find((c: any) => c.status === 'BREAK') ?? null);
  const cell = (co: string, sl: string) => data.cells.find((c: any) => c.company === co && c.subledger === sl);
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-md">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-xs text-gray-600">
              <th className="px-4 py-2 text-left font-semibold">Company</th>
              {data.subledgers.map((s: any) => <th key={s.id} className="px-3 py-2 text-center font-semibold">{s.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {data.companies.map((co: string) => (
              <tr key={co} className="border-b border-gray-50">
                <td className="px-4 py-2 font-semibold">{co}</td>
                {data.subledgers.map((s: any) => {
                  const c = cell(co, s.id);
                  if (!c || c.status === 'NA') return <td key={s.id} className="px-3 py-2 text-center text-xs text-gray-400" title="No subledger for this company">n/a</td>;
                  const brk = c.status === 'BREAK';
                  const active = sel && sel.company === co && sel.subledger === s.id;
                  return (
                    <td key={s.id} className="px-2 py-1.5">
                      <button onClick={() => setSel(c)} className={cn('w-full rounded-md border px-2 py-1.5 text-center text-xs transition',
                        brk ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100' : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
                        active && 'ring-2 ring-sf-primary')}>
                        <div className="font-semibold">{c.status}</div>
                        {brk && c.items.filter((i: any) => i.status === 'BREAK').map((i: any) => (
                          <div key={i.reconItem} className="tabular-nums">{c.items.length > 1 ? `${i.reconItem.split('_')[0]} ` : ''}{nf(i.differenceLc)} {i.localCurrency}</div>
                        ))}
                        {brk && <div className="tabular-nums text-[10px] text-red-500">USD {nf(c.absDifferenceUsd, 0)} abs</div>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">S/4HANA (US01, DE01, MX01) integrates assets and the material ledger into ACDOCA, so those tie by design; ECC (BR01, CA01) and the
        standalone lease and revenue subledgers reconcile to their GL control accounts. Leases reconcile in the IFRS view (0L + 2L). Difference = subledger − GL, GL sign.</p>
      {sel && (
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-md">
          <div className="mb-2 text-sm font-bold text-gray-900">{sel.company} · {data.subledgers.find((s: any) => s.id === sel.subledger)?.label} · {data.periodEnd}</div>
          <table className="w-full text-xs">
            <thead><tr className="text-left text-gray-500">
              {['Item', 'Control accounts', 'Ledger', 'Source system', 'Subledger (LC)', 'GL (LC)', 'Difference (LC)', 'Difference (USD)', 'Status'].map((h) => <th key={h} className="py-1 pr-3">{h}</th>)}
            </tr></thead>
            <tbody>
              {sel.items.map((i: any) => (
                <tr key={i.reconItem} className="border-t border-gray-100">
                  <td className="py-1 pr-3">{i.reconItem}</td><td className="pr-3">{i.controlAccounts}</td><td className="pr-3">{i.ledgerView}</td><td className="pr-3">{i.sourceSystem}</td>
                  <td className="pr-3 tabular-nums">{nf(i.subledgerBalanceLc)} {i.localCurrency}</td><td className="pr-3 tabular-nums">{nf(i.glBalanceLc)}</td>
                  <td className={cn('pr-3 tabular-nums', i.status === 'BREAK' && 'font-semibold text-red-600')}>{nf(i.differenceLc)}</td>
                  <td className="pr-3 tabular-nums">{fmt('usd', i.differenceUsd)}</td><td className="pr-3">{i.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {sel.items.filter((i: any) => i.explanation).map((i: any) => <p key={i.reconItem} className="mt-2 text-sm text-gray-700"><span className="font-semibold">Explanation: </span>{i.explanation}</p>)}
        </div>
      )}
    </div>
  );
}

export default function SubledgerPage() {
  const { apiCompanies, deps, empty } = usePageDeps();
  const meta = useQuery(() => fetchSubledgerMeta(), []);
  const [tab, setTab] = useState('tieout');
  const [anchor, setAnchor] = useState('2026-10');
  const [side, setSide] = useState('AR');
  const [assetClass, setAssetClass] = useState('');
  const params = useMemo(() => ({ anchor, ...(tab === 'arap' ? { side } : {}), ...(tab === 'assets' && assetClass ? { assetClass } : {}) }), [anchor, tab, side, assetClass]);
  const key = JSON.stringify(params);
  const { data, loading, error, current } = useQuery(() => fetchSubledger(tab, apiCompanies, params), [tab, key, ...deps]);
  const load = (r: StatementRow) => fetchSubledgerDrill(r.drill!, r.id, apiCompanies, params).then((d: any) => d.rows as StatementRow[]);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap gap-1">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={cn('rounded-md px-3 py-1.5 text-sm', tab === t.id ? 'bg-sf-primary text-white' : 'text-gray-700 hover:bg-gray-100')}>{t.label}</button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-end gap-3">
          <Select label="Period end" value={anchor} onChange={setAnchor} options={(meta.data?.months ?? ['2026-10']).map((m: string) => ({ id: m, label: `${m} month-end` }))} />
          {tab === 'arap' && <Select label="Ledger" value={side} onChange={setSide} options={[{ id: 'AR', label: 'Receivables (AR)' }, { id: 'AP', label: 'Payables (AP)' }]} />}
          {tab === 'assets' && <Select label="Asset class" value={assetClass} onChange={setAssetClass}
            options={[{ id: '', label: 'All classes' }, ...(meta.data?.assetClasses ?? []).map((c: string) => ({ id: c, label: c }))]} />}
        </div>
      </div>
      <PageState loading={loading} error={error} empty={empty}>
        {data && current && (
          <div className="space-y-6">
            <SpecView kpis={data.kpis} />
            {tab === 'tieout' && <TieOutMatrix key={key} data={data} />}
            {data.tree && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gray-700">{data.tree.title}</h3>
                <StatementTable key={`${tab}-${key}-${deps.join('|')}`} columns={data.tree.columns} rows={data.tree.rows} loadChildren={load} currency="LC"
                  csvName={`subledger_${tab}${tab === 'arap' ? `_${side}` : ''}_${anchor}`} />
              </div>
            )}
            <SpecView panels={data.panels} />
            {tab === 'arap' && <PartnerItems side={side} anchor={anchor} companies={apiCompanies} deps={deps} />}
          </div>
        )}
      </PageState>
    </div>
  );
}
