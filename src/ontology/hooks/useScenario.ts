import { useCallback, useEffect, useState } from "react";
import { api, type FinNetwork, type FinPlan, type FinResult, type Preset, type Shock } from "../lib/api";

/**
 * Shared scenario state for the Studio, Impact Map, Mitigation and Execute pages.
 *
 * Held in a module-level store rather than React context so a scenario survives navigation between the pages
 * (the app shell routes with a switch, not a router).
 */
interface Store {
  disruption: Shock | null;
  result: FinResult | null;
  plan: FinPlan | null;
  error: string | null;
  running: boolean;
}

let store: Store = { disruption: null, result: null, plan: null, error: null, running: false };
const listeners = new Set<() => void>();

function set(patch: Partial<Store>) {
  store = { ...store, ...patch };
  listeners.forEach((l) => l());
}

export const DEFAULT_DISRUPTION: Shock = {
  kind: "liquidity", targets: ["MX01"], severity: 0.7, durationDays: 126,
  label: "Liquidity squeeze: MX01 inflows -70% for 18 weeks, facility pulled",
};

export function useScenario() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);

  const run = useCallback(async (d: Shock) => {
    set({ running: true, error: null, disruption: d });
    try {
      const { result, plan } = await api.scSimulate(d);
      set({ result, plan, running: false });
    } catch (e: any) {
      set({ error: String(e?.message || e), running: false, result: null, plan: null });
    }
  }, []);

  const reset = useCallback(() => set({ disruption: null, result: null, plan: null, error: null }), []);
  return { ...store, run, reset };
}

let netCache: FinNetwork | null = null;
let presetCache: Preset[] | null = null;

/** The entities, their links and inputs, and the presets. Fetched once and cached module-wide. */
export function useNetwork() {
  const [net, setNet] = useState<FinNetwork | null>(netCache);
  const [presets, setPresets] = useState<Preset[] | null>(presetCache);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let dead = false;
    if (!netCache) {
      api.scNetwork().then((n) => { netCache = n; if (!dead) setNet(n); }).catch((e) => { if (!dead) setError(String(e.message || e)); });
    }
    if (!presetCache) {
      api.scPresets().then((p) => { presetCache = p; if (!dead) setPresets(p); }).catch(() => { /* presets are a convenience */ });
    }
    return () => { dead = true; };
  }, []);
  return { net, presets, error };
}

export const KIND_LABEL: Record<string, string> = {
  fx: "FX shock",
  default: "Customer default",
  liquidity: "Liquidity squeeze",
  close: "Close disruption",
};

export const KIND_HINT: Record<string, string> = {
  fx: "One or more local currencies fall against USD. Net assets translate into a CTA loss in equity, open foreign-currency " +
      "items revalue through P&L, and the group debt-to-equity moves against the covenant.",
  default: "A customer stops paying. Its open AR is written off net of the recovery rate, the cash it would have paid in the " +
           "horizon never arrives, and new credit sales to it should stop.",
  liquidity: "An entity's inflows fall and its undrawn facility is pulled. Weeks of liquidity drop toward the floor; the entities " +
             "it owes intercompany wait for their cash.",
  close: "Subledgers post late at period end. Days to close move out and part of the month's cost is unrecorded unless it is accrued.",
};

/** What the severity slider means for each kind. */
export const SEVERITY_LABEL: Record<string, string> = {
  fx: "Currency fall vs USD", default: "Share of AR lost", liquidity: "Inflow drop", close: "Share of activity late",
};
export const DURATION_LABEL: Record<string, string> = {
  fx: "Horizon (days)", default: "Horizon (days)", liquidity: "Duration (days)", close: "Days late",
};
