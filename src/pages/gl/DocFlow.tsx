import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { fetchGl, fetchGlDocument } from '@/lib/api';
import CsvTable from '@/components/CsvTable';
import PageState from '@/components/PageState';

// Document flow / audit journal (FB03 relationship browser): search by accounting document, reference document (AWKEY), reference,
// clearing or reversed document; then reference document > accounting document > G/L line items > linked customer / vendor items.
const LINE_COLS = [{ key: 'ledger', label: 'Ledger' }, { key: 'lineId', label: 'Item' }, { key: 'postingKey', label: 'PK' }, { key: 'accountType', label: 'Acct type' },
  { key: 'glAccount', label: 'G/L account' }, { key: 'glAccountName', label: 'Name' }, { key: 'amountLc', label: 'Amount (LC)', fmt: 'num' }, { key: 'localCurrency', label: 'LC' },
  { key: 'enteredAmount', label: 'Amount (doc. curr.)', fmt: 'num' }, { key: 'enteredCurrency', label: 'Curr.' }, { key: 'thirdPartyName', label: 'Customer / vendor' },
  { key: 'profitCenter', label: 'Profit center' }, { key: 'segment', label: 'Segment' }, { key: 'lineText', label: 'Item text' }, { key: 'clearingDoc', label: 'Clearing doc.' },
  { key: 'clearingDate', label: 'Clearing date' }];
const TRACE_COLS = [{ key: 'ledger', label: 'Ledger' }, { key: 'glAccount', label: 'G/L account' }, { key: 'glAccountName', label: 'Name' }, { key: 'postingKeys', label: 'Posting keys' },
  { key: 'lines', label: 'Lines', fmt: 'num' }, { key: 'debitLc', label: 'Debit (LC)', fmt: 'num' }, { key: 'creditLc', label: 'Credit (LC)', fmt: 'num' },
  { key: 'accountDetermination', label: 'Account determination' }, { key: 'matchedRules', label: 'Matched rules' }, { key: 'determinationStatus', label: 'Status' }];
const ITEM_COLS = [{ key: 'ledger', label: 'Subledger' }, { key: 'partner', label: 'Customer / vendor' }, { key: 'lineId', label: 'Item' }, { key: 'docType', label: 'Doc. type' },
  { key: 'glAccount', label: 'Recon. account' }, { key: 'netDueDate', label: 'Net due' }, { key: 'amountLc', label: 'Amount (LC)', fmt: 'num' }, { key: 'itemStatus', label: 'Status' },
  { key: 'clearingDoc', label: 'Clearing doc.' }, { key: 'clearingDate', label: 'Clearing date' }];

export function DocumentView({ co, year, doc, onOpen }: { co: string; year: string; doc: string; onOpen?: (co: string, year: string, doc: string) => void }) {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { setD(null); fetchGlDocument(co, year, doc).then(setD).catch((e) => setErr(String(e.message ?? e))); }, [co, year, doc]);
  if (err) return <p className="text-sm text-red-600">{err}</p>;
  if (!d) return <p className="text-sm text-gray-500">Loading document…</p>;
  const h = d.header;
  const Field = ({ k, v }: { k: string; v: any }) => <div><div className="text-[10px] uppercase tracking-wide text-gray-500">{k}</div><div className="text-sm text-gray-900">{v || '—'}</div></div>;
  const link = (x?: string) => x && onOpen ? <button className="text-sf-primary underline" onClick={() => onOpen(co, year, x)}>{x}</button> : x;
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-md">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded bg-amber-50 px-2 py-1 font-mono text-amber-800">Reference document {h.awtyp} {h.awtypText ? `(${h.awtypText})` : ''} · {h.awkey}{h.aworg ? ` / ${h.aworg}` : ''}</span>
          <span className="text-gray-400">→</span>
          <span className="rounded bg-sky-50 px-2 py-1 font-mono text-sky-800">Accounting document {co} {year} {doc}</span>
          <span className="text-gray-400">→</span>
          <span className="rounded bg-gray-100 px-2 py-1 text-gray-700">{d.lines.length} G/L line items</span>
          {d.openItems.length > 0 && <><span className="text-gray-400">→</span><span className="rounded bg-emerald-50 px-2 py-1 text-emerald-800">{d.openItems.length} customer / vendor items</span></>}
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
          <Field k="Company code" v={`${co} ${h.companyName ?? ''}`} /><Field k="Document type (BLART)" v={`${h.docType} ${h.docTypeText ?? ''}`} />
          <Field k="SAP component" v={h.sapComponent} /><Field k="Business transaction" v={`${h.busTransaction ?? ''} ${h.busTransactionText ?? ''}`} />
          <Field k="Posting / document date" v={`${h.postingDate} / ${h.documentDate}`} /><Field k="Entered" v={`${h.entryTs} by ${h.createdBy}`} />
          <Field k="Transaction code" v={h.tcode} /><Field k="Reference (XBLNR)" v={h.reference} /><Field k="Header text" v={h.headerText} />
          <Field k="Number range / sequence" v={`${h.nrRange ?? ''} ${h.seqNo ?? ''}`} /><Field k="Manual / reversal" v={`${h.isManual ? 'Manual' : 'Automatic'}${h.isReversal ? ' · reversal' : ''}`} />
          <Field k="Reversed document" v={link(h.reversedDoc)} />
        </div>
      </div>
      <CsvTable title="G/L line items (BSEG / ACDOCA)" columns={LINE_COLS} rows={d.lines} csvName={`document_${co}_${year}_${doc}`} />
      <CsvTable title="Account determination trace" columns={TRACE_COLS} rows={d.trace} csvName={`document_${co}_${year}_${doc}_trace`} />
      <CsvTable title="Linked customer / vendor items (BSID/BSAD, BSIK/BSAK)" columns={ITEM_COLS} rows={d.openItems} csvName={`document_${co}_${year}_${doc}_items`}
        onRowClick={(r) => r.clearingDoc && onOpen?.(co, year, r.clearingDoc)} />
    </div>
  );
}

export default function DocFlow({ initialSearch = '' }: { initialSearch?: string }) {
  const [text, setText] = useState(initialSearch); const [search, setSearch] = useState(initialSearch);
  const [data, setData] = useState<any>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null);
  const [sel, setSel] = useState<{ co: string; year: string; doc: string } | null>(null);
  useEffect(() => {
    setLoading(true); setError(null);
    fetchGl('docflow', [], search ? { search } : {}).then((d: any) => { setData(d); if (d.matches.length === 1) setSel({ co: d.matches[0].co, year: d.matches[0].fy, doc: d.matches[0].doc }); })
      .catch((e) => setError(String(e.message ?? e))).finally(() => setLoading(false));
  }, [search]);
  const valid = /^[A-Za-z0-9_\-/ .]{1,40}$/.test(text.trim());
  return (
    <div className="space-y-4">
      <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (valid) { setSel(null); setSearch(text.trim()); } }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Accounting document, reference document (AWKEY), reference, clearing document…"
          className="w-[480px] rounded-md border border-gray-300 px-3 py-1.5 text-sm" />
        <button disabled={!valid} className="flex items-center gap-1 rounded-md bg-sf-primary px-3 py-1.5 text-sm text-white disabled:opacity-40"><Search className="h-4 w-4" /> Display (FB03)</button>
        {search && <button type="button" className="text-xs text-gray-500 underline" onClick={() => { setText(''); setSearch(''); setSel(null); }}>clear</button>}
      </form>
      <PageState loading={loading} error={error} empty={false}>
        {data && (
          <CsvTable title={data.sample ? 'Sample documents with a reference document (Oct 2026) - select one' : `Documents matching "${search}"`} csvName="document_flow_search"
            columns={[{ key: 'co', label: 'Company' }, { key: 'fy', label: 'Year' }, { key: 'doc', label: 'Accounting document' }, { key: 'pd', label: 'Posting date' },
              { key: 'comp', label: 'SAP component' }, { key: 'awtyp', label: 'Ref. transaction (AWTYP)' }, { key: 'awkey', label: 'Reference document (AWKEY)' }]}
            rows={data.matches} onRowClick={(r) => setSel({ co: r.co, year: r.fy, doc: r.doc })} max={50} />
        )}
      </PageState>
      {sel && <DocumentView {...sel} onOpen={(co, year, doc) => setSel({ co, year, doc })} />}
    </div>
  );
}
