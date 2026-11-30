import { usePageDeps } from '@/hooks/useFilters';
import { useQuery } from '@/hooks/useQuery';
import { fetchPage } from '@/lib/api';
import { formatDollar, formatNumber, formatPct, cn } from '@/lib/utils';
import MetricCard, { Gauge } from '@/components/MetricCard';
import ChartCard from '@/components/ChartCard';
import DataTable from '@/components/DataTable';
import ReactECharts from '@/components/Chart';
import Bars from '@/components/Bars';
import PageState from '@/components/PageState';
import type { PageId } from '@/components/Sidebar';

// Every Finance Enterprise page is a spec from the server (routes/api*.ts): KPI cards, then panels of ranked bars,
// trend lines and tables. Formats: usd, pct, num, days, x, date, text.
const PALETTE = ['#29b5e8', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#64748b'];
export function fmt(kind: string | undefined, v: any): string {
  if (v === null || v === undefined || v === '') return '—';
  switch (kind) {
    case 'usd': return formatDollar(Number(v));
    case 'pct': return formatPct(Number(v));
    case 'num': return formatNumber(Number(v));
    case 'days': return `${Number(v).toFixed(1)} d`;
    case 'x': return Number(v).toFixed(2);
    case 'date': return String(v).slice(0, 10);
    default: return String(v);
  }
}

function LinePanel({ p }: { p: any }) {
  const rows = p.rows ?? [];
  return (
    <ReactECharts keepOrder option={{
      tooltip: { trigger: 'axis', valueFormatter: (v: number) => fmt(p.fmt, v) }, legend: { top: 0 },
      grid: { left: 60, right: 20, bottom: 30, top: 40 },
      xAxis: { type: 'category', data: rows.map((r: any) => r[p.x]) },
      yAxis: { type: 'value', axisLabel: { formatter: (v: number) => fmt(p.fmt, v) } },
      series: p.series.map((s: any, i: number) => ({
        name: s.name, type: 'line', smooth: true, showSymbol: rows.length < 40, connectNulls: true,
        data: rows.map((r: any) => (r[s.key] === null || r[s.key] === undefined ? null : Number(r[s.key]))), itemStyle: { color: PALETTE[i % PALETTE.length] },
        ...(i === 0 && p.refLine ? { markLine: { silent: true, symbol: 'none', data: [{ yAxis: p.refLine }], lineStyle: { color: '#ef4444', type: 'dashed' } } } : {}),
      })),
    }} style={{ height: 300 }} />
  );
}

/** KPI cards and panels of one page spec. Reused by the subledger tabs. */
export function SpecView({ kpis = [], panels = [], onNavigate }: { kpis?: any[]; panels?: any[]; onNavigate?: (p: PageId) => void }) {
  return (
    <div className="space-y-6">
      {kpis.length > 0 && (
        <div className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2', kpis.length > 4 ? 'lg:grid-cols-4' : `lg:grid-cols-${Math.max(kpis.length, 1)}`)}>
          {kpis.map((k: any) => (
            <MetricCard key={k.title} title={k.title} value={fmt(k.fmt, k.value)} icon={Gauge} delta={k.hint}
              deltaType={k.good === undefined || k.good === null ? 'neutral' : k.good ? 'positive' : 'negative'}
              accent="border-sky-300/50 bg-gradient-to-br from-sky-50 to-cyan-50" />
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {panels.map((p: any) => (
          <ChartCard key={p.title} title={p.title} subtitle={p.subtitle} className={p.span === 2 ? 'lg:col-span-2' : undefined}>
            {p.kind === 'bars' && (
              <Bars rows={p.rows} label={p.label} value={p.value} color={p.color ?? '#29b5e8'} format={(v) => fmt(p.fmt, v)}
                height={Math.max(180, Math.min(420, 28 * (p.rows?.length ?? 0) + 40))} leftPad={220} />
            )}
            {p.kind === 'line' && <LinePanel p={p} />}
            {p.kind === 'table' && (
              (p.rows ?? []).length === 0 ? <p className="text-sm text-gray-500">None.</p> :
              <DataTable data={(p.rows ?? []).map((r: any) => (p.linkKey && onNavigate ? { ...r, __page: r[p.linkKey] } : r))}
                columns={p.columns.map((c: any) => ({ key: c.key, label: c.label, format: c.fmt ? (v: any) => fmt(c.fmt, v) : undefined }))}
                onRowClick={p.linkKey && onNavigate ? (r: any) => r.__page && onNavigate(r.__page as PageId) : undefined} />
            )}
          </ChartCard>
        ))}
      </div>
    </div>
  );
}

export default function FinancePage({ page, onNavigate }: { page: PageId; onNavigate?: (p: PageId) => void }) {
  const { apiCompanies, apiCategories, deps, empty } = usePageDeps();
  const { data, loading, error } = useQuery(() => fetchPage(page, apiCompanies, apiCategories), [page, ...deps]);
  return (
    <PageState loading={loading} error={error} empty={empty}>
      <SpecView kpis={data?.kpis} panels={data?.panels} onNavigate={onNavigate} />
    </PageState>
  );
}
