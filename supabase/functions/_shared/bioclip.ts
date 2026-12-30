/**
 * Talks to our own spider identifier (BioCLIP 2, see services/spider-vision).
 * It answers first when `leads` is on in spider_vision_settings. When it's off, it looks in the background and only its answer is kept.
 */
import type { Verdict } from "./species-identification.ts";
import { type Place, viewFor } from "./first-look.ts";
import { genusOf, sameFamily, stem } from "./spider-names.ts";

export interface Guess { name: string; family: string; common: string; p: number }
export interface View { species: Guess[]; genus: { name: string; p: number }; family: { name: string; p: number } }
export interface Look { spider: number; nearest_other: string | null; us: View; world: View; ms: number; first: boolean }
export type Looked = { ok: true; look: Look; ms: number } | { ok: false; error: string; ms: number };
export interface Vision { url: string; key: string; leads: boolean }

export const OURS = "bioclip-2";

/** The server sleeps between photos and needs up to 15 seconds or so to wake. Whoever needs an answer sooner stops waiting first. */
const PATIENCE_MS = 90_000;

export function photoBytes(dataUrl: string): Uint8Array {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Where the identifier is and how to use it. Null when it's switched off or can't be read. Never throws. */
export async function visionSettings(admin: any): Promise<Vision | null> {
  try {
    const { data, error } = await admin.rpc("get_spider_vision").maybeSingle();
    if (error) console.warn("Vision settings:", error.message);
    return data?.url && data?.key ? { url: data.url, key: data.key, leads: data.leads === true } : null;
  } catch { return null; }
}

/** One look at a photo. Never throws. */
export async function lookAt(vision: Vision, dataUrl: string): Promise<Looked> {
  const started = Date.now();
  try {
    const res = await fetch(`${vision.url}/identify`, {
      method: "POST", headers: { "x-spider-key": vision.key, "Content-Type": "application/octet-stream" },
      body: photoBytes(dataUrl) as unknown as BodyInit, signal: AbortSignal.timeout(PATIENCE_MS),
    });
    const ms = Date.now() - started;
    if (!res.ok) { await res.body?.cancel(); return { ok: false, error: `HTTP ${res.status}`, ms }; }
    const look = await res.json() as Look;
    return look?.us?.species?.length && look?.world?.species?.length ? { ok: true, look, ms } : { ok: false, error: "empty answer", ms };
  } catch (e) {
    return { ok: false, error: e instanceof DOMException && e.name === "TimeoutError" ? "timeout" : "no answer", ms: Date.now() - started };
  }
}

/** Wakes the server while a player is still choosing a photo. */
export async function wake(vision: Vision): Promise<void> {
  const res = await fetch(vision.url, { signal: AbortSignal.timeout(PATIENCE_MS) });
  await res.body?.cancel();
}

export function placeOf(at?: { latitude?: number | null; longitude?: number | null } | null): Place {
  const lat = at?.latitude, lon = at?.longitude;
  if (typeof lat !== "number" || typeof lon !== "number") return "unknown";
  const mainland = lat > 24 && lat < 49.5 && lon > -125 && lon < -66;
  const alaska = lat > 51 && lat < 72 && lon > -180 && lon < -129;
  const hawaii = lat > 18 && lat < 23 && lon > -161 && lon < -154;
  const caribbean = lat > 17 && lat < 19 && lon > -68 && lon < -64;
  return mainland || alaska || hawaii || caribbean ? "us" : "elsewhere";
}

/** One row for species_model_comparisons. Ranks the player's answer didn't reach are left empty. */
export function comparisonRow(verdict: Verdict, readers: string[], answerMs: number, looked: Looked, place: Place) {
  const named = verdict.outcome === "identified";
  const pick = looked.ok ? viewFor(looked.look, place).view.species[0] : null;
  const both = named && pick;
  return {
    outcome: verdict.outcome, answer_name: named ? verdict.scientificName : null, answer_level: named ? verdict.level : null, answer_family: named ? verdict.family : null,
    answer_confidence: named ? verdict.confidence : null, answer_ms: answerMs, answer_readers: readers.join(" + "),
    bioclip_ok: looked.ok, bioclip_error: looked.ok ? null : looked.error, bioclip_ms: looked.ms, bioclip_cold: looked.ok ? looked.look.first : null,
    picked: pick?.name ?? null, picked_p: pick?.p ?? null, bioclip: looked.ok ? looked.look : null,
    same_species: both && verdict.level === "species" ? stem(pick.name) === stem(verdict.scientificName) : null,
    same_genus: both && verdict.level !== "family" ? genusOf(pick.name) === genusOf(verdict.scientificName) : null,
    same_family: both ? sameFamily(pick.family, verdict.family) : null,
  };
}

/** Lets work finish after the player has their answer. */
export function inBackground(work: Promise<unknown>) {
  const quiet = work.catch((e) => console.warn("Background work:", e instanceof Error ? e.message : e));
  (globalThis as any).EdgeRuntime?.waitUntil?.(quiet);
}
