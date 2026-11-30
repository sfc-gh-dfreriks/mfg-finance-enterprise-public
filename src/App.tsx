import { useEffect, useMemo, useState } from 'react';
import { FilterProvider, useFilters } from '@/hooks/useFilters';
import Sidebar, { NAV_ITEMS, type PageId } from '@/components/Sidebar';
import AskCortex from '@/components/AskCortex';
import AskCortexPage from '@/pages/AskCortexPage';
import FinancePage from '@/pages/FinancePage';
import { IncomeStatement, BalanceSheetStatement } from '@/pages/Statements';
import SubledgerPage from '@/pages/SubledgerPage';
import GeneralLedgerPage from '@/pages/GeneralLedgerPage';
import DataSources from '@/pages/DataSources';
import FieldMapping from '@/pages/FieldMapping';
import SapMetadata from '@/pages/SapMetadata';
import Lineage from '@/pages/Lineage';
import Pipeline3D from '@/pages/Pipeline3D';
import ASK_TOPICS from '@/ask_topics.json';
import { NATIVE, STATIC, fetchDeliverables, type Deliverable } from '@/lib/api';

// Engine pages are always shown, whatever CONFIG.DELIVERABLES says.
const ENGINE_PAGES = new Set<string>(['ask-cortex', 'overview', 'data-sources', 'field-mapping', 'sap-metadata', 'lineage', 'pipeline-3d']);

// Ask Cortex: per-page topic (server TOPICS in routes/askCortex.ts) + suggested questions.
const ASK: Record<string, { topic: string; suggestions: string[] }> = ASK_TOPICS.pages;

// Business pages are server-driven specs rendered by FinancePage; the engine pages keep their own components.
const FIN_PAGES: PageId[] = ['overview', 'profitability', 'plan', 'balance-sheet', 'working-capital', 'cash', 'fx', 'close', 'intercompany',
  'tax-expense'];
const PAGE_COMPONENTS = {
  'ask-cortex': AskCortexPage,
  ...Object.fromEntries(FIN_PAGES.map((id) => [id, (props: { onNavigate?: (p: PageId) => void }) => <FinancePage page={id} {...props} />])),
  'income-statement': IncomeStatement,
  'bs-statement': BalanceSheetStatement,
  subledger: SubledgerPage,
  'general-ledger': GeneralLedgerPage,
  'data-sources': DataSources,
  'field-mapping': FieldMapping,
  'sap-metadata': SapMetadata,
  lineage: Lineage,
  'pipeline-3d': Pipeline3D,
} as unknown as Record<PageId, React.FC<{ onNavigate?: (p: PageId) => void }>>;

function AppShell() {
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  useEffect(() => { fetchDeliverables().then(setDeliverables); }, []);
  // Pages excluded for this landscape (no row, or no table, means included).
  const excluded = useMemo(() => deliverables
    .filter((d) => d.kind === 'page' && !d.included && !ENGINE_PAGES.has(d.componentId) && NAV_ITEMS.some((n) => n.id === d.componentId))
    .map((d) => ({ id: d.componentId as PageId, label: d.label || NAV_ITEMS.find((n) => n.id === d.componentId)!.label, reason: d.reason })), [deliverables]);
  useEffect(() => { if (excluded.some((e) => e.id === activePage)) setActivePage('overview'); }, [excluded, activePage]);
  const navItem = NAV_ITEMS.find((n) => n.id === activePage)!;
  const Icon = navItem.icon;
  const PageComponent = PAGE_COMPONENTS[activePage];
  const { dataVersion } = useFilters();
  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar activePage={activePage} onNavigate={setActivePage} excluded={excluded} />
      <main className="ml-64 min-h-screen p-6">
        <div className="mb-6 flex items-center gap-3">
          <Icon className="h-6 w-6 text-sf-primary" />
          <h1 className="text-2xl font-bold text-sf-deeper">{navItem.label}</h1>
        </div>
        {NATIVE && (
          <div className="mb-4 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2 text-xs text-sky-900">
            Snowflake Native App: live queries over synthetic data bundled in this installation (SAP A = ECC, SAP B = S/4HANA, all non-SAP sources on).
            Ask Cortex runs live. Switching source systems needs the full deployment.
          </div>
        )}
        {STATIC && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
            Public demo: a read-only snapshot of synthetic data (SAP A = ECC, SAP B = S/4HANA, all non-SAP sources on). Filters show all companies or one,
            each for all fiscal years or one. Cortex answers are pre-generated for the suggested questions.
          </div>
        )}
        {ASK[activePage] && (
          <div className="mb-6">
            <AskCortex key={`${activePage}-${dataVersion}`} topic={ASK[activePage].topic}
              label={`Ask Cortex about ${navItem.label}`} suggestions={ASK[activePage].suggestions} />
          </div>
        )}
        <PageComponent onNavigate={setActivePage} />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <FilterProvider>
      <AppShell />
    </FilterProvider>
  );
}
