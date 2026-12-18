import { useMemo, useState } from "react";
import { useNetwork, useScenario, KIND_LABEL } from "../hooks/useScenario";
import { money } from "../lib/severity";
import { AskCortex } from "../components/AskCortex";
import { BuiltOn } from "../components/SourceBadge";
import { EntityMap, hitColor, hitScore } from "../components/EntityMap";

/**
 * Where the shock lands: the entities on a map, linked by their intercompany balances, and the chain from the shock
 * to each entity it reaches, step by step.
 */
export default function ImpactMap() {
  const { net } = useNetwork();
  const { disruption, result } = useScenario();
  const [sel, setSel] = useState<string | null>(null);
  const impacts = useMemo(() => new Map(result?.entities.map((e) => [e.node_id, e]) ?? []), [result]);
  const focus = sel ? impacts.get(sel) : null;
  const ent = sel ? net?.entities.find((e) => e.node_id === sel) : null;

  if (!net) return <div className="text-sm text-slate-500">Loading entities…</div>;
  if (!result) return <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Run a scenario in Scenario Studio first.</div>;

  const chain: { title: string; body: string; tone: string }[] = [];
  const s = result.shock;
  chain.push({ title: `${KIND_LABEL[s.kind]}`, tone: "bg-slate-800",
    body: `${s.label ?? s.targets.join(", ")}: severity ${Math.round(s.severity * 100)}%, ${s.durationDays} days.` });
  for (const e of result.entities.filter((x) => x.hop === 0)) {
    const parts: string[] = [];
    if (e.ctaUsd) parts.push(`translation ${money(e.ctaUsd)} to equity`);
    if (e.pnlPreTaxUsd) parts.push(`${e.pnlPreTaxUsd < 0 ? "loss" : "gain"} ${money(Math.abs(e.pnlPreTaxUsd))} pre-tax`);
    if (e.cashImpactUsd) parts.push(`cash ${money(e.cashImpactUsd)}`);
    if (e.liquidityGapUsd > 0) parts.push(`liquidity ${e.liquidityWeeksAfter.toFixed(1)} weeks, ${money(e.liquidityGapUsd)} below the floor`);
    if (e.closeDaysAfter > e.closeDaysBefore) parts.push(`closes in ${e.closeDaysAfter} workdays, ${money(e.unrecordedUsd)} unrecorded`);
    chain.push({ title: `${e.node_id} ${e.node_name}`, body: parts.join("; ") || "no material effect", tone: "bg-red-600" });
  }
  for (const l of result.links.filter((x) => x.atRiskUsd > 0)) {
    chain.push({ title: `Intercompany ${l.seller} → ${l.buyer}`, tone: "bg-orange-500",
      body: `${l.buyer} pays its intercompany payables last: ${l.seller} waits for ${money(l.atRiskUsd)} (Intercompany Balance links Legal Entity).` });
  }
  for (const c of result.customers) {
    chain.push({ title: `${c.customer_name}`, tone: "bg-red-500",
      body: `${money(c.open_ar_usd)} open AR at ${c.company_code}, risk class ${c.risk_class}: ${money(c.lossUsd)} written off after recovery.` });
  }
  chain.push({ title: "Group", tone: "bg-sky-700",
    body: `Net income ${money(result.totals.netIncomeAtRiskUsd)}, equity ${money(result.totals.equityAtRiskUsd)}, D/E ${result.totals.groupDebtToEquityBefore.toFixed(3)} → ${result.totals.groupDebtToEquityAfter.toFixed(3)} against ${result.totals.covenantLimit}.` });

  return (
    <div className="space-y-4">
      <BuiltOn walks="Finance Scenario revalues FX Exposure, defaults Customer, drains Cash Position, delays Period Close and propagates along Intercompany Balance, which links Legal Entity." />
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="space-y-2">
          <EntityMap entities={net.entities} links={result.links} impacts={impacts} selected={sel} onSelect={setSel} height={460} />
          <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
            {[["#dc2626", "hard hit"], ["#f97316", "hit"], ["#facc15", "touched"], ["#29B5E8", "not hit"]].map(([c, l]) => (
              <span key={l} className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />{l}</span>
            ))}
            <span>arc width = intercompany receivable; red dashed = held up by the shock · click an entity</span>
          </div>
          {ent && (
            <div className="rounded-xl border border-gray-200 bg-white p-4 text-xs shadow-md">
              <div className="mb-2 text-sm font-semibold text-slate-800">{ent.node_name} <span className="text-slate-500">({ent.node_id}, {ent.source_system})</span></div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1 md:grid-cols-3">
                <div>Revenue TTM <b>{money(ent.revenue_ttm_usd)}</b></div><div>Equity <b>{money(ent.equity_usd)}</b></div>
                <div>Debt / equity <b>{ent.debt_to_equity.toFixed(3)}</b></div><div>Liquidity <b>{money(ent.liquidity_usd)}</b></div>
                <div>Weekly outflow <b>{money(ent.weekly_outflow_usd)}</b></div><div>Facility headroom <b>{money(ent.facility_headroom_usd)}</b></div>
                <div>Net assets <b>{money(ent.net_assets_usd)}</b> in {ent.currency}</div><div>DSO <b>{ent.dso}</b></div><div>Days to close <b>{ent.workdays_to_close}</b></div>
              </div>
              {focus && <div className="mt-2 rounded bg-slate-50 p-2" style={{ borderLeft: `4px solid ${hitColor(hitScore(focus))}` }}>
                After the shock: equity {money(focus.equityAfter)}, D/E {focus.debtToEquityAfter.toFixed(3)}, liquidity {focus.liquidityWeeksAfter.toFixed(1)} weeks, close {focus.closeDaysAfter} workdays.
              </div>}
            </div>
          )}
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-800">How it spreads</h3>
          {chain.map((c, i) => (
            <div key={i} className="flex gap-3 rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
              <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${c.tone}`}>{i + 1}</div>
              <div><div className="text-xs font-semibold text-slate-800">{c.title}</div><div className="text-xs text-slate-600">{c.body}</div></div>
            </div>
          ))}
          {disruption && <AskCortex topic="ripple" args={{ disruption }} label="Ask Cortex how it spreads"
            suggestions={["Which entity is hit hardest, and why?", "Which intercompany balances carry the shock?"]} />}
        </div>
      </div>
    </div>
  );
}
