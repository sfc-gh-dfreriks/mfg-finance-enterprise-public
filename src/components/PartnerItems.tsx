import { useState } from 'react';
import { useQuery } from '@/hooks/useQuery';
import { fetchGl } from '@/lib/api';
import CsvTable from '@/components/CsvTable';
import { DocumentView } from '@/pages/gl/DocFlow';
import { cn } from '@/lib/utils';

// Customer / vendor line items (FBL5N / FBL1N) under the AR & AP aging tab: open or cleared items with reconciliation account, net due date,
// clearing document; clicking an item opens its accounting document (FB03) with G/L lines.
export default function PartnerItems({ side, anchor, companies, deps }: { side: string; anchor: string; companies: string[]; deps: unknown[] }) {
  const [status, setStatus] = useState('OPEN');
  const [sel, setSel] = useState<{ co: string; year: string; doc: string } | null>(null);
  const { data, loading, error } = useQuery(() => fetchGl('partner-items', companies, { side, anchor, ...(status ? { status } : {}) }), [side, anchor, status, ...deps]);
  const ar = side === 'AR';
  const cols = [{ key: 'companyCode', label: 'Company' }, { key: 'partner', label: ar ? 'Customer' : 'Vendor' }, { key: 'partnerName', label: 'Name' },
    { key: 'documentId', label: 'Document' }, { key: 'lineId', label: 'Item' }, { key: 'docType', label: 'Doc. type' }, { key: 'postingDate', label: 'Posting date' },
    { key: 'netDueDate', label: 'Net due date' }, { key: 'daysOverdue', label: 'Days overdue', fmt: 'num' }, { key: 'reconAccount', label: 'Recon. account' },
    { key: 'amountLc', label: 'Amount (LC)', fmt: 'num' }, { key: 'localCurrency', label: 'LC' }, { key: 'itemStatus', label: 'Status' },
    { key: 'clearingDoc', label: 'Clearing doc.' }, { key: 'clearingDate', label: 'Clearing date' }];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold text-gray-700">{ar ? 'Customer line items (FBL5N)' : 'Vendor line items (FBL1N)'}</h3>
        {[['OPEN', 'Open items'], ['CLEARED', 'Cleared items'], ['', 'All items']].map(([id, label]) => (
          <button key={id || 'all'} onClick={() => setStatus(id)} className={cn('rounded-md px-2 py-1 text-xs', status === id ? 'bg-sf-primary text-white' : 'border border-gray-200 text-gray-700')}>{label}</button>
        ))}
        {data && <span className="text-xs text-gray-500">{data.shown} of {data.total} items shown (newest first; current item status, posted up to {anchor}); click an item for its journal entry</span>}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading && !data && <p className="text-sm text-gray-500">Loading…</p>}
      {data && <CsvTable title={ar ? 'Customer items' : 'Vendor items'} columns={cols} rows={data.rows} csvName={`fbl${ar ? '5n' : '1n'}_${status || 'all'}_${anchor}`}
        onRowClick={(r) => setSel({ co: r.companyCode, year: r.fiscalYear, doc: r.documentId })} rowTone={(r) => (Number(r.daysOverdue) > 90 ? 'bad' : undefined)} />}
      {sel && <DocumentView {...sel} onOpen={(co, year, doc) => setSel({ co, year, doc })} />}
    </div>
  );
}
