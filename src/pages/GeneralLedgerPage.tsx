import { useMemo, useState } from 'react';
import { usePageDeps } from '@/hooks/useFilters';
import { useQuery } from '@/hooks/useQuery';
import { fetchGl, fetchGlDrill, fetchGlMeta } from '@/lib/api';
import PageState from '@/components/PageState';
import StatementTable, { type StatementRow } from '@/components/StatementTable';
import CsvTable from '@/components/CsvTable';
import { SpecView } from '@/pages/FinancePage';
import DocFlow from '@/pages/gl/DocFlow';
import { AccountDetermination, CloseCockpit } from '@/pages/gl/CloseViews';
import { cn } from '@/lib/utils';

// General Ledger & Journals: SAP core financials reports with the SAP transaction / Fiori app in each tab label.
// Coverage follows the usual subledger-accounting report set; naming follows SAP (component, business transaction, document type, AWTYP).
const TABS = [
  { id: 'balances', label: 'G/L Account Balances (FAGLB03 / FAGLL03H)', api: 'balances', drill: 'drill' },
  { id: 'trial', label: 'Trial Balance (S_ALR_87012277)', api: 'trial-balance', drill: 'drill' },
  { id: 'analyzer', label: 'Journal Entry Analyzer (S_ALR_87012287)', api: 'analyzer', drill: 'analyzer/drill' },
  { id: 'docflow', label: 'Document Flow (FB03)' },
  { id: 'gaps', label: 'Document Number Gaps (RFBNUM00)', api: 'gaps' },
  { id: 'accdet', label: 'Account Determination (OBYC / AO90 / VKOA)', api: 'accdet' },
  { id: 'close', label: 'Financial Close Exceptions', api: 'close' },
] as const;
type TabId = (typeof TABS)[number]['id'];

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

export default function GeneralLedgerPage() {
  const { apiCompanies, deps, empty } = usePageDeps();
  const meta = useQuery(() => fetchGlMeta(), []);
  const [tab, setTab] = useState<TabId>('balances');
  const [anchor, setAnchor] = useState('2026-10');
  const [ledger, setLedger] = useState('0L');
  const [scope, setScope] = useState('month');
  const [docSearch, setDocSearch] = useState('');
  const t = TABS.find((x) => x.id === tab)!;
  const params = useMemo(() => ({ anchor, ...(['balances', 'trial', 'analyzer'].includes(tab) ? { ledger } : {}), ...(tab === 'analyzer' ? { scope } : {}) }), [anchor, ledger, scope, tab]);
  const key = JSON.stringify(params);
  const api = 'api' in t ? t.api : null;
  const { data, loading, error, current } = useQuery(() => (api ? fetchGl(api, apiCompanies, params) : Promise.resolve(null)), [tab, key, ...deps]);
  const load = (r: StatementRow) => fetchGlDrill('drill' in t ? t.drill : 'drill', r.drill!, r.id, apiCompanies, params).then((d: any) => d.rows as StatementRow[]);
  const months = tab === 'close' ? meta.data?.closeMonths ?? ['2026-10'] : meta.data?.months ?? ['2026-10'];
  const go = (id: string, search?: string) => { setDocSearch(search ?? ''); setTab(id as TabId); };
  const tables = (data?.panels ?? []).filter((p: any) => p.kind === 'table');
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap gap-1">
          {TABS.map((x) => (
            <button key={x.id} onClick={() => go(x.id)} className={cn('rounded-md px-3 py-1.5 text-sm', tab === x.id ? 'bg-sf-primary text-white' : 'text-gray-700 hover:bg-gray-100')}>{x.label}</button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-end gap-3">
          {tab !== 'docflow' && tab !== 'accdet' && (
            <Select label={tab === 'gaps' ? 'Fiscal year of' : 'Period end'} value={months.includes(anchor) ? anchor : months[0]} onChange={setAnchor}
              options={months.map((m: string) => ({ id: m, label: `${m} month-end` }))} />
          )}
          {['balances', 'trial', 'analyzer'].includes(tab) && <Select label="Ledger" value={ledger} onChange={setLedger} options={meta.data?.ledgers ?? [{ id: '0L', label: '0L' }]} />}
          {tab === 'analyzer' && <Select label="Scope" value={scope} onChange={setScope} options={[{ id: 'month', label: 'Posting period' }, { id: 'ytd', label: 'Fiscal year to date' }]} />}
        </div>
      </div>
      {tab === 'docflow' ? <DocFlow key={docSearch} initialSearch={docSearch} /> : (
        <PageState loading={loading} error={error} empty={empty}>
          {data && current && (tab === 'close' ? <CloseCockpit data={data} onTab={go} /> : tab === 'accdet' ? <AccountDetermination data={data} /> : (
            <div className="space-y-6">
              <SpecView kpis={data.kpis} />
              {data.tree && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-gray-700">{data.tree.title}</h3>
                  <StatementTable key={`${tab}-${key}-${deps.join('|')}`} columns={data.tree.columns} rows={data.tree.rows} loadChildren={load}
                    currency={tab === 'analyzer' ? 'USD' : 'LC'} csvName={`gl_${tab}_${anchor}_${ledger}`} />
                </div>
              )}
              {tables.map((p: any) => <CsvTable key={p.title} title={p.title} columns={p.columns} rows={p.rows} csvName={`gl_${tab}_${p.title.replace(/\W+/g, '_')}`}
                rowTone={(r) => (Number(r.missingCount) > 0 || Number(r.outOfOrderCount) > 0 ? 'bad' : undefined)} />)}
              <SpecView panels={(data.panels ?? []).filter((p: any) => p.kind !== 'table')} />
            </div>
          ))}
        </PageState>
      )}
    </div>
  );
}
