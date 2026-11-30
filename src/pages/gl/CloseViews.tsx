import { useState } from 'react';
import { SpecView, fmt } from '@/pages/FinancePage';
import CsvTable, { downloadCsv } from '@/components/CsvTable';
import { cn } from '@/lib/utils';

// Financial close exceptions (S/4HANA Financial Closing cockpit style): grouped by severity and SAP component, each with a suggested SAP action
// and a link to the tab where it can be investigated. Account determination: rules grouped by SAP component and transaction key.
const SEV_TONE: Record<string, string> = { HIGH: 'border-red-200 bg-red-50 text-red-700', MEDIUM: 'border-amber-200 bg-amber-50 text-amber-800', LOW: 'border-sky-200 bg-sky-50 text-sky-800' };
const TAB_LABEL: Record<string, string> = { analyzer: 'Journal Entry Analyzer', accdet: 'Account determination', docflow: 'Document flow', balances: 'G/L account balances', trial: 'Trial balance' };
const CLOSE_COLS = [{ key: 'severity', label: 'Severity' }, { key: 'sapComponent', label: 'SAP component' }, { key: 'companyCode', label: 'Company' }, { key: 'ledger', label: 'Ledger' },
  { key: 'exceptionLabel', label: 'Exception' }, { key: 'reference', label: 'Reference' }, { key: 'amountLc', label: 'Amount (LC)' }, { key: 'localCurrency', label: 'LC' },
  { key: 'amountUsd', label: 'Amount (USD)' }, { key: 'explanation', label: 'Explanation' }, { key: 'suggestedAction', label: 'Suggested SAP action' }];

export function CloseCockpit({ data, onTab }: { data: any; onTab: (tab: string, search?: string) => void }) {
  const all = data.groups.flatMap((g: any) => g.components.flatMap((c: any) => c.items));
  return (
    <div className="space-y-6">
      <SpecView kpis={data.kpis} />
      <div className="flex justify-end"><button className="rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50"
        onClick={() => downloadCsv(`close_exceptions_${data.periodEnd}`, CLOSE_COLS, all)}>CSV export ({all.length})</button></div>
      {data.total === 0 && <p className="text-sm text-gray-500">No close exceptions for {data.periodEnd}.</p>}
      {data.groups.map((g: any) => (
        <div key={g.severity} className="space-y-3">
          <h3 className={cn('inline-block rounded-md border px-2 py-0.5 text-xs font-bold', SEV_TONE[g.severity])}>{g.severity} severity</h3>
          {g.components.map((c: any) => (
            <div key={c.component} className="rounded-xl border border-gray-200 bg-white shadow-sm">
              <div className="border-b border-gray-100 px-4 py-2 text-sm font-semibold text-gray-800">{c.component}</div>
              {c.items.map((i: any) => (
                <div key={i.reference + i.exceptionType} className="grid grid-cols-1 gap-2 border-b border-gray-50 px-4 py-3 text-sm md:grid-cols-12">
                  <div className="md:col-span-3"><div className="font-semibold text-gray-900">{i.exceptionLabel}</div>
                    <div className="text-xs text-gray-500">{i.companyCode} · ledger {i.ledger} · {i.sourceSystem}</div></div>
                  <div className="md:col-span-2 font-mono text-xs">{i.reference}<div className="tabular-nums text-gray-700">{Number(i.amountLc).toLocaleString('en-US', { maximumFractionDigits: 2 })} {i.localCurrency}</div>
                    <div className="text-gray-500">{fmt('usd', i.amountUsd)}</div></div>
                  <div className="md:col-span-3 text-xs text-gray-600">{i.explanation}{i.detail ? <div className="text-gray-400">{i.detail}</div> : null}</div>
                  <div className="md:col-span-3 text-xs"><span className="font-semibold text-gray-700">Suggested action: </span>{i.suggestedAction}</div>
                  <div className="md:col-span-1"><button className="text-xs text-sf-primary underline"
                    onClick={() => onTab(i.relatedTab, /^\d{6,}$/.test(i.reference) ? i.reference : undefined)}>{TAB_LABEL[i.relatedTab] ?? 'Open'}</button></div>
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
      <SpecView panels={data.panels} />
    </div>
  );
}

const RULE_COLS = [{ key: 'sapComponent', label: 'SAP component' }, { key: 'config', label: 'Configuration (transaction · table)' }, { key: 'transaction', label: 'Business transaction' },
  { key: 'ruleKey', label: 'Transaction key / rule' }, { key: 'condition', label: 'Condition' }, { key: 'companyCode', label: 'Company' }, { key: 'debitAccount', label: 'Debit account' },
  { key: 'creditAccount', label: 'Credit account' }, { key: 'debitLines', label: 'Debit lines', fmt: 'num' }, { key: 'creditLines', label: 'Credit lines', fmt: 'num' },
  { key: 'usage', label: 'Used' }, { key: 'chart', label: 'Chart check' }];

export function AccountDetermination({ data }: { data: any }) {
  const [comp, setComp] = useState('');
  const [onlyIssues, setOnlyIssues] = useState(false);
  const rows = data.rules.filter((r: any) => (!comp || r.sapComponent === comp) && (!onlyIssues || r.chart !== 'OK' || r.usage === 'Unused'));
  return (
    <div className="space-y-6">
      <SpecView kpis={data.kpis} panels={data.panels.filter((p: any) => p.kind !== 'table')} />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {['', ...data.components].map((c: string) => (
          <button key={c || 'all'} onClick={() => setComp(c)} className={cn('rounded-md px-2 py-1', comp === c ? 'bg-sf-primary text-white' : 'border border-gray-200 text-gray-700')}>{c || 'All components'}</button>
        ))}
        <label className="ml-3 flex items-center gap-1 text-xs text-gray-600"><input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} /> Only unused / not in chart</label>
      </div>
      <CsvTable title="Account determination rules (OBYC, AO90, VKOA, FS00 / SKB1, lease and RAR posting rules)" columns={RULE_COLS} rows={rows} csvName="account_determination"
        rowTone={(r) => (r.chart !== 'OK' ? 'bad' : undefined)} max={500} />
    </div>
  );
}
