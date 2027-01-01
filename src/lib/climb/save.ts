import type { ClimbSpider, Run } from "./climb.ts";

/** Kept in this browser only. Everything here is a nicety: if storage is off, the game still plays. */
const CUPS = "sl_demo_cups", RUN = "sl_demo_run", A_DAY = 86_400_000;
export type Whose = "own" | "starter" | "borrowed";

/** How many Demo Cups have been won here. */
export const readCups = () => { try { return Number(localStorage.getItem(CUPS)) || 0; } catch { return 0; } };
export const addCup = () => { try { localStorage.setItem(CUPS, String(readCups() + 1)); } catch { /* just not remembered */ } };

/** A demo tournament in progress, so a phone call or a refresh doesn't end it. */
export const saveRun = (run: Run, whose: Whose) => { try { localStorage.setItem(RUN, JSON.stringify({ at: Date.now(), run, whose })); } catch { /* just not remembered */ } };
export const clearRun = () => { try { localStorage.removeItem(RUN); } catch { /* nothing to clear */ } };
export function readRun(now = Date.now()): { run: Run; whose: Whose } | null {
  try {
    const kept = JSON.parse(localStorage.getItem(RUN) ?? "null");
    const run = kept?.run as Run | undefined, whole = (s?: ClimbSpider | null) => !!s?.id && typeof s.hit_points === "number";
    return run && now - kept.at < A_DAY && !run.over && whole(run.me) && whole(run.foe) && run.fight?.me && run.fight?.foe && Array.isArray(run.beaten) && Array.isArray(run.owned) ? { run, whose: kept.whose } : null;
  } catch { return null; }
}
