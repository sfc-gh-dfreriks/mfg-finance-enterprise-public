import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePageDeps } from '@/hooks/useFilters';
import { useQuery } from '@/hooks/useQuery';
import { fetchPage, fetchStatement, fetchStatementDrill, fetchStatementMeta, type StatementKind } from '@/lib/api';
import MetricCard, { Gauge } from '@/components/MetricCard';
import ChartCard from '@/components/ChartCard';
import DataTable from '@/components/DataTable';
import PageState from '@/components/PageState';
import StatementTable, { type StatementRow } from '@/components/StatementTable';
import Waterfall from '@/components/Waterfall';
import { fmt } from '@/pages/FinancePage';

// Income statement in the eight formats (single-step, multi-step, comparative, common-size, variance, segmented /
// contribution margin, driver-based, composite) and the classified balance sheet (classified, comparative, common-size).
// The server builds the tree (routes/api_statements.ts); deeper levels load on expand.

const FORMATS: { id: string; label: string; hint: string }[] = [
  { id: 'multi', label: 'Multi-step', hint: 'Gross profit, EBITDA, EBIT and pretax subtotals' },
  { id: 'single', label: 'Single-step', hint: 'Revenues less total expenses' },
  { id: 'comparative', label: 'Comparative', hint: 'Months, quarters or period vs prior year' },
  { id: 'common', label: 'Common-size', hint: 'Each line as % of revenue' },
  { id: 'variance', label: 'Variance', hint: 'Actual vs budget, forecast or prior year' },
  { id: 'segmented', label: 'Segmented / contribution', hint: 'Columns by segment or company, contribution margin' },
  { id: 'driver', label: 'Driver-based', hint: 'Volume x price, unit cost and a prior-year bridge' },
  { id: 'composite', label: 'Composite', hint: 'Actual, prior year, budget, variances and % of revenue' },
];
const NEEDS_PY = (f: string, compare: string, version: string) => f === 'composite' || f === 'driver' || (f === 'comparative' && compare === 'py') || (f === 'variance' && version === 'PY');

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

function Kpis({ page }: { page: string }) {
  const { apiCompanies, apiCategories, deps } = usePageDeps();
  const { data } = useQuery(() => fetchPage(page, apiCompanies, apiCategories), [page, ...deps]);
  const kpis = data?.kpis ?? [];
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {kpis.map((k: any) => (
        <MetricCard key={k.title} title={k.title} value={fmt(k.fmt, k.value)} icon={Gauge} delta={k.hint}
          deltaType={k.good === undefined || k.good === null ? 'neutral' : k.good ? 'positive' : 'negative'}
          accent="border-sky-300/50 bg-gradient-to-br from-sky-50 to-cyan-50" />
      ))}
    </div>
  );
}

function Notes({ notes }: { notes?: string[] }) {
  if (!notes?.length) return null;
  return <ul className="space-y-0.5 text-xs text-gray-500">{notes.map((n) => <li key={n}>• {n}</li>)}</ul>;
}

function useStatement(stmt: StatementKind, params: Record<string, string>) {
  const { apiCompanies, apiCategories, deps, empty } = usePageDeps();
  const key = JSON.stringify(params);
  const q = useQuery(() => fetchStatement(stmt, apiCompanies, apiCategories, params), [stmt, key, ...deps]);
  const load = (r: StatementRow) => fetchStatementDrill(stmt, r.drill!, r.id, apiCompanies, apiCategories, params).then((d: any) => d.rows as StatementRow[]);
  return { ...q, load, empty, key: `${key}|${deps.join('|')}` };
}

function Controls({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm">{children}</div>;
}

export function IncomeStatement() {
  const meta = useQuery(() => fetchStatementMeta(), []);
  const { apiCompanies } = usePageDeps();
  const [format, setFormat] = useState('multi');
  const [period, setPeriod] = useState('TTM');
  const [anchor, setAnchor] = useState('2026-10');
  const [compare, setCompare] = useState('py');
  const [version, setVersion] = useState('BUDGET');
  const [segmentBy, setSegmentBy] = useState('segment');
  const [ledger, setLedger] = useState('USGAAP');
  const [eliminate, setEliminate] = useState(true);
  // Prior-year comparisons need a window inside the data (January 2025 onward): switch TTM to YTD for those formats.
  useEffect(() => { if (NEEDS_PY(format, compare, version) && period === 'TTM') setPeriod('YTD'); }, [format, compare, version, period]);
  const params = useMemo(() => ({ format, period, anchor, compare, version, segmentBy, ledger, eliminate: eliminate ? '1' : '0' }),
    [format, period, anchor, compare, version, segmentBy, ledger, eliminate]);
  const { data, loading, error, load, empty, key } = useStatement('pnl', params);
  const months: string[] = meta.data?.months ?? [];
  const fmtHint = FORMATS.find((f) => f.id === format)?.hint;
  const dr = data?.drivers;
  return (
    <div className="space-y-6">
      <Kpis page="overview" />
      <Controls>
        <Select label="Format" value={format} onChange={setFormat} options={FORMATS} />
        <Select label="Period" value={period} onChange={setPeriod} options={[{ id: 'TTM', label: 'Trailing 12 months' }, { id: 'FY', label: 'Fiscal year' },
          { id: 'YTD', label: 'Year to date' }, { id: 'QTD', label: 'Quarter to date' }, { id: 'MONTH', label: 'Month' }]} />
        <Select label="Through" value={anchor} onChange={setAnchor} options={months.map((m) => ({ id: m, label: m }))} />
        {format === 'comparative' && <Select label="Compare" value={compare} onChange={setCompare}
          options={[{ id: 'py', label: 'Period vs prior year' }, { id: 'months', label: 'Last 6 months' }, { id: 'quarters', label: 'Last 4 quarters' }]} />}
        {format === 'variance' && <Select label="Versus" value={version} onChange={setVersion}
          options={[...(meta.data?.versions ?? ['BUDGET']).map((v: string) => ({ id: v, label: v })), { id: 'PY', label: 'Prior year' }]} />}
        {format === 'segmented' && <Select label="Columns" value={segmentBy} onChange={setSegmentBy}
          options={[{ id: 'segment', label: 'Segment' }, { id: 'company', label: 'Company code (consolidation)' }]} />}
        <Select label="Ledger" value={ledger} onChange={setLedger} options={(meta.data?.ledgers ?? [{ id: 'USGAAP', label: 'Leading ledger 0L (US GAAP)' }])} />
        <label className={`flex items-center gap-1.5 pb-1 text-sm ${apiCompanies.length ? 'text-gray-400' : 'text-gray-700'}`}
          title="Applies to the GROUP view (no company selected)">
          <input type="checkbox" checked={eliminate} disabled={apiCompanies.length > 0} onChange={(e) => setEliminate(e.target.checked)} />
          Eliminate intercompany
        </label>
        <span className="pb-1 text-xs text-gray-500">{fmtHint}</span>
      </Controls>
      <PageState loading={loading} error={error} empty={empty}>
        <div className="space-y-4">
          {format === 'driver' && dr && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <MetricCard title="Volume (units)" value={fmt('num', dr.summary.volumeCur)} icon={Gauge} delta={`PY ${fmt('num', dr.summary.volumePy)}`} deltaType="neutral" />
                <MetricCard title="Average price" value={fmt('usd', dr.summary.avgPriceCur)} icon={Gauge} delta={`PY ${fmt('usd', dr.summary.avgPricePy)}`} deltaType="neutral" />
                <MetricCard title="Unit standard cost" value={fmt('usd', dr.summary.unitCostCur)} icon={Gauge} delta={`PY ${fmt('usd', dr.summary.unitCostPy)}`} deltaType="neutral" />
              </div>
              <ChartCard title="Net income bridge: prior year to current" subtitle={dr.summary.note}>
                <Waterfall steps={dr.bridge} height={340} />
              </ChartCard>
            </>
          )}
          {data?.waterfall && format !== 'driver' && (
            <ChartCard title="Revenue to net income" subtitle={`${data.columns.find((c: any) => c.kind === 'amt' && (format !== 'segmented' || c.key === 'tot'))?.label ?? ''} · ${data.scope.companies.join(', ')}${data.scope.eliminate ? ' after IC elimination' : ''}`}>
              <Waterfall steps={data.waterfall} />
            </ChartCard>
          )}
          {data && <StatementTable key={key} columns={data.columns} rows={data.rows} loadChildren={load} csvName={`income_statement_${format}_${anchor}`} />}
          {format === 'driver' && dr && (
            <ChartCard title="Drivers by product (volume x price, unit standard cost)">
              <DataTable data={dr.table} columns={[{ key: 'segment', label: 'Segment' }, { key: 'material', label: 'Product' },
                { key: 'volPy', label: 'Volume PY', format: (v: any) => fmt('num', v) }, { key: 'volCur', label: 'Volume', format: (v: any) => fmt('num', v) },
                { key: 'pricePy', label: 'Price PY', format: (v: any) => fmt('usd', v) }, { key: 'priceCur', label: 'Price', format: (v: any) => fmt('usd', v) },
                { key: 'unitCostCur', label: 'Unit std cost', format: (v: any) => fmt('usd', v) },
                { key: 'volumeEffect', label: 'Volume effect', format: (v: any) => fmt('usd', v) }, { key: 'priceEffect', label: 'Price effect', format: (v: any) => fmt('usd', v) },
                { key: 'unitCostEffect', label: 'Unit cost effect', format: (v: any) => fmt('usd', v) }]} />
            </ChartCard>
          )}
          {format === 'driver' && data && !dr && <p className="text-sm text-amber-700">Driver bridge needs a prior-year window inside the data: pick YTD, QTD or Month in 2026.</p>}
          <Notes notes={data?.notes} />
        </div>
      </PageState>
    </div>
  );
}

export function BalanceSheetStatement() {
  const meta = useQuery(() => fetchStatementMeta(), []);
  const { apiCompanies } = usePageDeps();
  const [format, setFormat] = useState('classified');
  const [anchor, setAnchor] = useState('2026-10');
  const [compareTo, setCompareTo] = useState('pye');
  const [eliminate, setEliminate] = useState(true);
  const params = useMemo(() => ({ format, anchor, compareTo, eliminate: eliminate ? '1' : '0' }), [format, anchor, compareTo, eliminate]);
  const { data, loading, error, load, empty, key } = useStatement('bs', params);
  const r = data?.ratios ?? {};
  return (
    <div className="space-y-6">
      <Kpis page="balance-sheet" />
      <Controls>
        <Select label="Format" value={format} onChange={setFormat} options={[{ id: 'classified', label: 'Classified' }, { id: 'comparative', label: 'Comparative' },
          { id: 'common', label: 'Common-size (% of total assets)' }]} />
        <Select label="As of" value={anchor} onChange={setAnchor} options={(meta.data?.months ?? []).map((m: string) => ({ id: m, label: `${m} month-end` }))} />
        {format === 'comparative' && <Select label="Change versus" value={compareTo} onChange={setCompareTo}
          options={[{ id: 'pye', label: 'Prior year-end' }, { id: 'pm', label: 'Prior month-end' }, { id: 'py', label: 'Same month prior year' }]} />}
        <label className={`flex items-center gap-1.5 pb-1 text-sm ${apiCompanies.length ? 'text-gray-400' : 'text-gray-700'}`} title="Applies to the GROUP view (no company selected)">
          <input type="checkbox" checked={eliminate} disabled={apiCompanies.length > 0} onChange={(e) => setEliminate(e.target.checked)} />
          Eliminate intercompany
        </label>
      </Controls>
      <PageState loading={loading} error={error} empty={empty}>
        <div className="space-y-4">
          {data && <StatementTable key={key} columns={data.columns} rows={data.rows} loadChildren={load} csvName={`balance_sheet_${format}_${anchor}`}
            defaultExpanded={['bs:A', 'bs:L', 'bs:E', 'bs:EQUITY', 'bs:CURRENT_ASSET', 'bs:NONCURRENT_ASSET', 'bs:CURRENT_LIABILITY', 'bs:NONCURRENT_LIABILITY']} />}
          {data && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[['Current ratio', fmt('x', r.cur)], ['Quick ratio', fmt('x', r.quick)], ['Debt to equity', fmt('x', r.de)],
                ['Working capital', fmt('usd', r.wc)], ['ROA (TTM)', fmt('pct', r.roa)], ['ROE (TTM)', fmt('pct', r.roe)]].map(([t, v]) => (
                <div key={t} className="rounded-lg border border-gray-200 bg-white px-3 py-2 shadow-sm">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{t}</div>
                  <div className="text-lg font-bold text-sf-deeper">{v}</div>
                </div>
              ))}
            </div>
          )}
          <Notes notes={data?.notes} />
        </div>
      </PageState>
    </div>
  );
}
