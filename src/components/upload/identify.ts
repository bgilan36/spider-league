import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { buildAttributes, rarityOf, type Attributes } from "../../../supabase/functions/_shared/spider-attributes.ts";
import { FAMILY_COMMON } from "../../../supabase/functions/_shared/species-identification.ts";

export interface SpiderStats extends Attributes { power_score: number; rarity: string }
export interface Match {
  species: string; confidence: number; level?: "species" | "genus" | "family"; reasoning?: string;
  family?: string; marks?: string; dangerLevel?: string; harmfulReason?: string | null; attributes?: SpiderStats;
}
export interface Identification {
  matches: Match[]; nickname: string; observed: string; quality: "very_high" | "high" | "medium" | "low";
  agreement?: "both" | "single" | "genus" | "family"; tier: string; seed: string;
}
export class IdentifyError extends Error { constructor(message: string, public code: "NOT_A_SPIDER" | "UNCLEAR" | "UNAVAILABLE" | "BUSY" | "OTHER") { super(message); } }

export function statsFor(label: string, seed: string): SpiderStats {
  const { level: _l, family: _f, ...a } = buildAttributes(label, seed);
  return { ...a, rarity: rarityOf(a.power_score) };
}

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
    throw new IdentifyError(details?.error ?? "We couldn't identify this spider just now. Your photo is safe. Try again, or name the kind yourself.", details?.code ?? (details?.isSpider === false ? "NOT_A_SPIDER" : "UNAVAILABLE"));
  }
  const s = data.seed || seed;
  const list: Match[] = (Array.isArray(data.topCandidates) && data.topCandidates.length ? data.topCandidates : [{ species: data.species, confidence: data.confidence }]).slice(0, 3);
  return {
    matches: list.map((m: Match & { scientificFamily?: string; reference?: { diagnosticFeatures?: string } | null }, i) => ({ ...m, family: m.scientificFamily, marks: fieldMarks(m.reference?.diagnosticFeatures), attributes: m.attributes ?? (i === 0 ? data.attributes : undefined) ?? statsFor(m.species, s) })),
    nickname: data.nickname ?? "", observed: data.observedFeatures ?? "", quality: data.identificationQuality ?? "low", agreement: data.agreement, tier: data.tierUsed ?? "unknown", seed: s,
  };
}

/** Kinds a player can choose themselves. Families only, so a guess can't claim a black widow. */
const NOT_OFFERED = new Set(["Sicariidae", "Atracidae", "Actinopodidae", "Ctenidae", "Desidae", "Coelotidae", "Trachelidae", "Miturgidae", "Zoropsidae", "Ctenizidae", "Mimetidae", "Dysderidae", "Segestriidae", "Selenopidae", "Corinnidae", "Dolomedidae", "Antrodiaetidae"]);
export const KINDS = [...new Map(Object.entries(FAMILY_COMMON).filter(([f]) => !NOT_OFFERED.has(f)).map(([family, name]) => [name, { name, label: `${family} sp. (${name})` }])).values()].sort((a, b) => a.name.localeCompare(b.name));
