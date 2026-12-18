import { Sparkles } from 'lucide-react';
import AskCortex from '@/components/AskCortex';
import ASK_TOPICS from '@/ask_topics.json';

const SUGGESTIONS = ASK_TOPICS.askCortexPage.suggestions;

export default function AskCortexPage() {
  return (
    <div className="max-w-4xl space-y-4">
      <div className="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-sky-50/60 p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-bold text-indigo-700">
          <Sparkles className="h-4 w-4" /> Cortex finance analysis (Cortex Agent FINANCE_ENTERPRISE_ANALYST)
        </div>
        <p className="mt-1 text-sm text-gray-600">
          Ask a question across P&L and profitability, plan vs actual, balance sheet, working capital, cash, FX, close and controls, intercompany, tax and T&E. The Cortex Agent answers with SQL it runs on the semantic view SEMANTIC.FINANCE_ENTERPRISE over the consumption-layer marts.</p>
      </div>
      <AskCortex topic="general" label="Ask the finance analyst agent" suggestions={SUGGESTIONS} />
    </div>
  );
}
