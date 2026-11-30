import ReactECharts from '@/components/Chart';

// Waterfall / bridge: totals as full bars from zero, deltas floating on an invisible base. Steps keep their order.
export interface Step { name: string; value: number; kind: 'total' | 'delta' }

export default function Waterfall({ steps, height = 300, unit = 1e6 }: { steps: Step[]; height?: number; unit?: number }) {
  let run = 0;
  const base: (number | string)[] = [], up: (number | string)[] = [], down: (number | string)[] = [], tot: (number | string)[] = [];
  for (const s of steps) {
    const v = s.value / unit;
    if (s.kind === 'total') { run = v; base.push(v < 0 ? v : 0); tot.push(Math.abs(v)); up.push('-'); down.push('-'); continue; }
    const lo = Math.min(run, run + v);
    base.push(lo); up.push(v >= 0 ? v : '-'); down.push(v < 0 ? -v : '-'); tot.push('-');
    run += v;
  }
  const fmt = (v: number) => `${v < 0 ? '(' : ''}${Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 1 })}${v < 0 ? ')' : ''}M`;
  return (
    <ReactECharts keepOrder style={{ height }} option={{
      grid: { left: 60, right: 20, top: 20, bottom: 60 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: (p: any) => { const s = steps[p[0].dataIndex]; return `${s.name}: ${fmt(s.value / unit)}`; } },
      xAxis: { type: 'category', data: steps.map((s) => s.name), axisLabel: { interval: 0, rotate: 30, fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { formatter: (v: number) => `${v.toLocaleString('en-US')}M` } },
      series: [
        { type: 'bar', stack: 'w', data: base, itemStyle: { color: 'transparent' }, emphasis: { disabled: true }, tooltip: { show: false } },
        { name: 'Total', type: 'bar', stack: 'w', data: tot, itemStyle: { color: '#29b5e8' }, barMaxWidth: 42,
          label: { show: true, position: 'top', fontSize: 10, formatter: (p: any) => fmt(steps[p.dataIndex].value / unit) } },
        { name: 'Increase', type: 'bar', stack: 'w', data: up, itemStyle: { color: '#10b981' }, barMaxWidth: 42 },
        { name: 'Decrease', type: 'bar', stack: 'w', data: down, itemStyle: { color: '#ef4444' }, barMaxWidth: 42 },
      ],
    }} />
  );
}
