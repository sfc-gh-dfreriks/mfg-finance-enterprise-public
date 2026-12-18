import { useEffect, useMemo, useState } from "react";
import { DEFAULT_DISRUPTION, DURATION_LABEL, KIND_HINT, KIND_LABEL, SEVERITY_LABEL, useNetwork, useScenario } from "../hooks/useScenario";
import { money } from "../lib/severity";
import type { Shock, ShockKind } from "../lib/api";
import { AskCortex } from "../components/AskCortex";
import { BuiltOn } from "../components/SourceBadge";
import { MetricCard } from "../components/Cards";
import { EntityMap } from "../components/EntityMap";

const KINDS: ShockKind[] = ["fx", "default", "liquidity", "close"];
const SEV_RANGE: Record<ShockKind, [number, number, number]> = { fx: [0.05, 0.5, 0.05], default: [0.1, 1, 0.1], liquidity: [0.1, 1, 0.1], close: [0.1, 1, 0.1] };
const DUR_RANGE: Record<ShockKind, [number, number, number]> = { fx: [30, 365, 30], default: [30, 180, 15], liquidity: [14, 182, 7], close: [1, 10, 1] };

/** Build a finance shock, run it, and read what it does to the group and to each entity. */
export default function ScenarioStudio() {
  const { net, presets, error: netError } = useNetwork();
  const { disruption, result, plan, running, error, run } = useScenario();
  const [draft, setDraft] = useState<Shock>(disruption ?? DEFAULT_DISRUPTION);

  useEffect(() => {
    if (net && !result && !running && !error) run(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net]);

  const options = useMemo(() => {
    if (!net) return [];
    if (draft.kind === "default") {
      const seen = new Map<string, { id: string; label: string }>();
      for (const c of net.credit) if (!seen.has(c.customer_id))
        seen.set(c.customer_id, { id: c.customer_id, label: `${c.customer_name} · risk ${c.risk_class} · ${money(c.open_ar_usd)} AR` });
      return [...seen.values()];
    }
    return net.entities.filter((e) => draft.kind !== "fx" || e.translated)
      .map((e) => ({ id: e.node_id, label: `${e.node_id} ${e.city} · ${e.currency}` }));
  }, [net, draft.kind]);

  const setKind = (kind: ShockKind) => {
    const p = presets?.find((x) => x.kind === kind);
    setDraft(p ? { kind, targets: p.targets, severity: p.severity, durationDays: p.durationDays }
               : { kind, targets: options[0] ? [options[0].id] : [], severity: 0.5, durationDays: 30 });
  };
  const toggle = (id: string) => setDraft((d) => {
    const has = d.targets.includes(id);
    const targets = has ? d.targets.filter((t) => t !== id) : [...d.targets, id];
    return { ...d, targets: targets.length ? targets : d.targets, label: undefined };
  });

  const impacts = useMemo(() => new Map(result?.entities.map((e) => [e.node_id, e]) ?? []), [result]);
  const t = result?.totals;
  const [sMin, sMax, sStep] = SEV_RANGE[draft.kind];
  const [dMin, dMax, dStep] = DUR_RANGE[draft.kind];

  if (netError) return <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{netError}</div>;

  return (
    <div className="space-y-4">
      <BuiltOn walks="Shocks run on the governed concepts: Legal Entity holds Cash Position and carries FX Exposure; Customer has Credit Limit and owes AR Items; Intercompany Balance links entities; Period Close closes each entity. Inputs are the ONTOLOGY.SCN_* views those concepts bind." />

      {presets && (
        <div className="grid gap-3 md:grid-cols-3">
          {presets.map((p) => (
            <button key={p.id} onClick={() => { const d = { ...p }; setDraft(d); run(d); }}
              className={`rounded-xl border p-3 text-left shadow-sm transition hover:border-sky-400 ${disruption?.label === p.label ? "border-sky-500 bg-sky-50" : "border-gray-200 bg-white"}`}>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-sky-700">{KIND_LABEL[p.kind]}</div>
              <div className="text-sm font-semibold text-slate-800">{p.label}</div>
              <div className="mt-1 text-xs text-slate-500">{p.blurb}</div>
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-md">
          <h3 className="text-sm font-semibold text-slate-800">Build a shock</h3>
          <div className="grid grid-cols-2 gap-2">
            {KINDS.map((k) => (
              <button key={k} onClick={() => setKind(k)}
                className={`rounded-lg border px-2 py-1.5 text-xs font-medium ${draft.kind === k ? "border-sky-500 bg-sky-50 text-sky-800" : "border-gray-200 text-slate-600 hover:bg-slate-50"}`}>
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">{KIND_HINT[draft.kind]}</p>
          <div>
            <div className="mb-1 text-xs font-medium text-slate-600">{draft.kind === "default" ? "Customers" : "Entities"}</div>
            <div className="max-h-44 space-y-1 overflow-auto">
              {options.map((o) => (
                <label key={o.id} className="flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" checked={draft.targets.includes(o.id)} onChange={() => toggle(o.id)} />{o.label}
                </label>
              ))}
            </div>
          </div>
          <label className="block text-xs text-slate-600">{SEVERITY_LABEL[draft.kind]}: <b>{Math.round(draft.severity * 100)}%</b>
            <input type="range" className="w-full" min={sMin} max={sMax} step={sStep} value={draft.severity}
              onChange={(e) => setDraft((d) => ({ ...d, severity: Number(e.target.value), label: undefined }))} />
          </label>
          <label className="block text-xs text-slate-600">{DURATION_LABEL[draft.kind]}: <b>{draft.durationDays}</b>
            <input type="range" className="w-full" min={dMin} max={dMax} step={dStep} value={draft.durationDays}
              onChange={(e) => setDraft((d) => ({ ...d, durationDays: Number(e.target.value), label: undefined }))} />
          </label>
          <button onClick={() => run({ ...draft, label: draft.label ?? `${KIND_LABEL[draft.kind]}: ${draft.targets.join(", ")}` })} disabled={running || !draft.targets.length}
            className="w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50">
            {running ? "Running…" : "Run scenario"}
          </button>
          {error && <div className="text-xs text-red-600">{error}</div>}
        </div>

        <div className="space-y-3">
          {t && (
            <div className="grid gap-3 md:grid-cols-4">
              <MetricCard label="Net income at risk" value={money(t.netIncomeAtRiskUsd)} sub="after tax"
                accent={t.netIncomeAtRiskUsd < 0 ? "from-red-50 to-rose-50 border-red-200" : undefined} />
              <MetricCard label="Translation (CTA)" value={money(t.ctaUsd)} sub="to equity, not P&L" />
              <MetricCard label="Cash at risk" value={money(t.cashAtRiskUsd)} sub={t.liquidityGapUsd > 0 ? `gap below floor ${money(t.liquidityGapUsd)}` : "no entity below the floor"}
                accent={t.liquidityGapUsd > 0 ? "from-red-50 to-rose-50 border-red-200" : undefined} />
              <MetricCard label="Group debt / equity" value={t.groupDebtToEquityAfter.toFixed(3)}
                sub={`was ${t.groupDebtToEquityBefore.toFixed(3)} · covenant ${t.covenantLimit}${t.covenantBreached ? " · BREACHED" : ""}`}
                accent={t.covenantBreached ? "from-red-50 to-rose-50 border-red-200" : undefined} />
            </div>
          )}
          {net && <EntityMap entities={net.entities} links={result?.links ?? net.ic_links} impacts={impacts} height={340} />}
          {result && plan && (
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-md">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-800">Entities hit</h3>
                <span className="text-xs text-slate-500">mitigation plan: {plan.totals.actions} S/4HANA actions, {plan.totals.protectedPct}% of {money(plan.totals.exposureUsd)} protected</span>
              </div>
              <table className="w-full text-xs">
                <thead className="text-left text-slate-500"><tr>
                  <th className="py-1">Entity</th><th>How</th><th className="text-right">CTA</th><th className="text-right">Pre-tax P&L</th>
                  <th className="text-right">Cash</th><th className="text-right">Liquidity weeks</th><th className="text-right">Close days</th>
                </tr></thead>
                <tbody>
                  {result.entities.map((e) => (
                    <tr key={e.node_id} className="border-t border-slate-100">
                      <td className="py-1 font-medium text-slate-800">{e.node_id} <span className="font-normal text-slate-500">{e.currency}</span></td>
                      <td className="text-slate-500">{e.hop === 0 ? "directly" : `via intercompany with ${e.causedBy}`}</td>
                      <td className="text-right">{money(e.ctaUsd)}</td>
                      <td className={`text-right ${e.pnlPreTaxUsd < 0 ? "text-red-600" : e.pnlPreTaxUsd > 0 ? "text-emerald-700" : ""}`}>{money(e.pnlPreTaxUsd)}</td>
                      <td className="text-right">{money(e.cashImpactUsd)}</td>
                      <td className={`text-right ${e.liquidityGapUsd > 0 ? "font-semibold text-red-600" : ""}`}>{e.liquidityWeeksBefore.toFixed(1)} → {e.liquidityWeeksAfter.toFixed(1)}</td>
                      <td className="text-right">{e.closeDaysBefore} → {e.closeDaysAfter}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <ul className="mt-3 list-disc space-y-0.5 pl-4 text-[11px] text-slate-500">
                {result.assumptions.map((a) => <li key={a}>{a}</li>)}
              </ul>
            </div>
          )}
          {disruption && <AskCortex topic="scenario" args={{ disruption }} label="Ask Cortex about this scenario"
            suggestions={["What matters most here, and what should we do this week?", "Does this breach the covenant, and how close does it get?"]} />}
        </div>
      </div>
    </div>
  );
}
