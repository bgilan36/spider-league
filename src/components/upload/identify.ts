import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { statsFor, type Stats as SpiderStats } from "../../../supabase/functions/_shared/catches.ts";
export { KINDS, statsFor } from "../../../supabase/functions/_shared/catches.ts";
export type { SpiderStats };

export interface Match {
  species: string; confidence: number; level?: "species" | "genus" | "family"; reasoning?: string;
  family?: string; marks?: string; dangerLevel?: string; harmfulReason?: string | null; attributes?: SpiderStats;
}
export interface Identification {
  matches: Match[]; nickname: string; observed: string; quality: "very_high" | "high" | "medium" | "low";
  agreement?: "both" | "single" | "genus" | "family"; tier: string; seed: string; findId?: string;
}
export class IdentifyError extends Error { constructor(message: string, public code: "NOT_A_SPIDER" | "UNCLEAR" | "UNAVAILABLE" | "BUSY" | "OTHER", public findId?: string) { super(message); } }

/** Field marks from our guide, ready to follow "What to look for:". */
const fieldMarks = (s?: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1).replace(/\.\s*$/, "") : undefined);

export type Step = { stage: "clues"; clues: string[] } | { stage: "tie_break" } | { stage: "second_opinion" };

/** Reads the answer as it arrives, passing each step along. Returns the last event. */
async function readSteps(res: Response, onStep: (s: Step) => void): Promise<{ status: number; body: any } | null> {
  const reader = res.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let buffer = "", last: { status: number; body: any } | null = null;
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buffer += decoder.decode(value, { stream: true });
    let end: number;
    while ((end = buffer.indexOf("\n\n")) >= 0) {
      const line = buffer.slice(0, end).replace(/^data: /, "");
      buffer = buffer.slice(end + 2);
      try { const event = JSON.parse(line); if (event.stage === "done") last = event; else onStep(event); } catch { /* skip a broken line */ }
    }
    if (done) return last;
  }
}

let wokenAt = 0;
/** Our identifier sleeps when nobody is uploading. This wakes it while the player is still choosing a photo. */
export function wakeIdentifier() {
  if (Date.now() - wokenAt < 5 * 60_000) return;
  wokenAt = Date.now();
  void supabase.functions.invoke("spider-identify", { body: { wake: true } }).catch(() => { /* only a head start */ });
}

export async function identify(image: string, seed: string, location: { latitude?: number; longitude?: number; name?: string } | null, onStep: (s: Step) => void = () => {}): Promise<Identification> {
  const { data: raw, error } = await supabase.functions.invoke("spider-identify", { body: { image, location, stream: true } });
  let data = raw, details: any = null;
  if (raw instanceof Response) {
    const end = await readSteps(raw, onStep).catch(() => null);
    data = end && end.status < 400 ? end.body : null;
    details = end?.body ?? null;
  } else if (error instanceof FunctionsHttpError) details = await error.context.json().catch(() => null);
  if (error || !data?.species) {
    throw new IdentifyError(details?.error ?? "We couldn't identify this spider just now. Your photo is safe. Try again in a minute.", details?.code ?? (details?.isSpider === false ? "NOT_A_SPIDER" : "UNAVAILABLE"), details?.find_id);
  }
  const s = data.seed || seed;
  const list: Match[] = (Array.isArray(data.topCandidates) && data.topCandidates.length ? data.topCandidates : [{ species: data.species, confidence: data.confidence }]).slice(0, 3);
  return {
    matches: list.map((m: Match & { scientificFamily?: string; reference?: { diagnosticFeatures?: string } | null }, i) => ({ ...m, family: m.scientificFamily, marks: fieldMarks(m.reference?.diagnosticFeatures), attributes: m.attributes ?? (i === 0 ? data.attributes : undefined) ?? statsFor(m.species, s) })),
    nickname: data.nickname ?? "", observed: data.observedFeatures ?? "", quality: data.identificationQuality ?? "low", agreement: data.agreement, tier: data.tierUsed ?? "unknown", seed: s, findId: data.find_id,
  };
}

export interface SavedSpider {
  spider: { id: string; nickname: string; species: string; image_url: string } & SpiderStats;
  new_species?: { count: number; xp: number; badge: string | null } | null;
}
export class SaveError extends Error { constructor(message: string, public code: string) { super(message); } }

/** Saves the spider on the server, which already knows what we saw in the photo. Safe to send twice. */
export async function addSpider(body: {
  find_id?: string; choice?: number; kind?: string; nickname: string; photo: string;
  place: { latitude: number | null; longitude: number | null; name: string; accuracy: number | null };
}): Promise<SavedSpider> {
  const { data, error } = await supabase.functions.invoke("add-spider", { body });
  if (!error && data?.spider) return data;
  const details = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : data;
  throw new SaveError(details?.error ?? "Check your connection and try again. Nothing was lost.", details?.code ?? "FAILED");
}
