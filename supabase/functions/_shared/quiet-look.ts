/**
 * A quiet second look at each photo by our own identifier (BioCLIP 2, see services/spider-vision).
 * It runs in the background and only records what it thought, so the two can be compared.
 * Nothing here may slow down, change or break the answer a player gets.
 */
import type { Verdict } from "./species-identification.ts";

interface Guess { name: string; family: string; common: string; p: number }
interface View { species: Guess[]; genus: { name: string; p: number }; family: { name: string; p: number } }
export interface Look { spider: number; nearest_other: string | null; us: View; world: View; ms: number; first: boolean }
export type QuietLook = { ok: true; look: Look; ms: number } | { ok: false; error: string; ms: number };

/** The server sleeps between photos and needs time to wake up. Nobody is waiting on this. */
const PATIENCE_MS = 90_000;

export function photoBytes(dataUrl: string): Uint8Array {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Null when the second look is switched off. Never throws. */
export async function lookQuietly(admin: any, dataUrl: string): Promise<QuietLook | null> {
  const started = Date.now();
  try {
    const { data, error } = await admin.rpc("get_spider_vision").maybeSingle();
    if (error) return { ok: false, error: `settings: ${error.message}`.slice(0, 200), ms: Date.now() - started };
    if (!data?.url || !data?.key) return null;
    const res = await fetch(`${data.url}/identify`, {
      method: "POST", headers: { "x-spider-key": data.key, "Content-Type": "application/octet-stream" },
      body: photoBytes(dataUrl) as unknown as BodyInit, signal: AbortSignal.timeout(PATIENCE_MS),
    });
    const ms = Date.now() - started;
    if (!res.ok) { await res.body?.cancel(); return { ok: false, error: `HTTP ${res.status}`, ms }; }
    const look = await res.json() as Look;
    return look?.us?.species?.length ? { ok: true, look, ms } : { ok: false, error: "empty answer", ms };
  } catch (e) {
    return { ok: false, error: e instanceof DOMException && e.name === "TimeoutError" ? "timeout" : "no answer", ms: Date.now() - started };
  }
}

/** Most photos carry no location and most players are in the US, so only a location elsewhere widens the search. */
export function outsideUS(at?: { latitude?: number | null; longitude?: number | null } | null): boolean {
  const lat = at?.latitude, lon = at?.longitude;
  if (typeof lat !== "number" || typeof lon !== "number") return false;
  const mainland = lat > 24 && lat < 49.5 && lon > -125 && lon < -66;
  const alaska = lat > 51 && lat < 72 && lon > -180 && lon < -129;
  const hawaii = lat > 18 && lat < 23 && lon > -161 && lon < -154;
  const caribbean = lat > 17 && lat < 19 && lon > -68 && lon < -64;
  return !(mainland || alaska || hawaii || caribbean);
}

/** Latin endings differ between lists (canosa, canosus), so they're ignored. */
const stem = (name: string) => name.toLowerCase().trim().replace(/^(\S+ \S+).*$/, "$1").replace(/(us|um|is|er|ra|a|e|i)$/, "");
const genusOf = (name: string) => name.trim().split(" ")[0].toLowerCase();

/** One row for species_model_comparisons. Ranks the player's answer didn't reach are left empty. */
export function comparisonRow(verdict: Verdict, readers: string[], answerMs: number, quiet: QuietLook, elsewhere: boolean) {
  const named = verdict.outcome === "identified";
  const view = quiet.ok ? (elsewhere ? quiet.look.world : quiet.look.us) : null;
  const pick = view?.species[0] ?? null;
  const both = named && pick;
  return {
    outcome: verdict.outcome, answer_name: named ? verdict.scientificName : null, answer_level: named ? verdict.level : null, answer_family: named ? verdict.family : null,
    answer_confidence: named ? verdict.confidence : null, answer_ms: answerMs, answer_readers: readers.join(" + "),
    bioclip_ok: quiet.ok, bioclip_error: quiet.ok ? null : quiet.error, bioclip_ms: quiet.ms, bioclip_cold: quiet.ok ? quiet.look.first : null,
    picked: pick?.name ?? null, picked_p: pick?.p ?? null, bioclip: quiet.ok ? quiet.look : null,
    same_species: both && verdict.level === "species" ? stem(pick.name) === stem(verdict.scientificName) : null,
    same_genus: both && verdict.level !== "family" ? genusOf(pick.name) === genusOf(verdict.scientificName) : null,
    same_family: both ? pick.family.toLowerCase() === verdict.family.toLowerCase() : null,
  };
}

/** Lets work finish after the player has their answer. */
export function inBackground(work: Promise<unknown>) {
  const quiet = work.catch((e) => console.warn("Quiet look:", e instanceof Error ? e.message : e));
  (globalThis as any).EdgeRuntime?.waitUntil?.(quiet);
}
