import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { buildAttributes, rarityOf, type Attributes } from "../../../supabase/functions/_shared/spider-attributes.ts";
import { FAMILY_COMMON } from "../../../supabase/functions/_shared/species-identification.ts";

export interface SpiderStats extends Attributes { power_score: number; rarity: string }
export interface Match {
  species: string; confidence: number; level?: "species" | "genus" | "family"; reasoning?: string;
  dangerLevel?: string; harmfulReason?: string | null; attributes?: SpiderStats;
}
export interface Identification {
  matches: Match[]; nickname: string; observed: string; quality: "very_high" | "high" | "medium" | "low";
  agreement?: "both" | "single" | "genus" | "family"; tier: string; seed: string;
}
export class IdentifyError extends Error { constructor(message: string, public code: "NOT_A_SPIDER" | "UNAVAILABLE" | "BUSY" | "OTHER") { super(message); } }

export function statsFor(label: string, seed: string): SpiderStats {
  const { level: _l, family: _f, ...a } = buildAttributes(label, seed);
  return { ...a, rarity: rarityOf(a.power_score) };
}

export async function identify(image: string, seed: string, location: { latitude?: number; longitude?: number; name?: string } | null): Promise<Identification> {
  const { data, error } = await supabase.functions.invoke("spider-identify", { body: { image, location } });
  if (error || !data?.species) {
    const details = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    throw new IdentifyError(details?.error ?? "We couldn't identify this spider just now. Your photo is safe. Try again, or name the kind yourself.", details?.code ?? (details?.isSpider === false ? "NOT_A_SPIDER" : "UNAVAILABLE"));
  }
  const s = data.seed || seed;
  const list: Match[] = (Array.isArray(data.topCandidates) && data.topCandidates.length ? data.topCandidates : [{ species: data.species, confidence: data.confidence }]).slice(0, 3);
  return {
    matches: list.map((m, i) => ({ ...m, attributes: m.attributes ?? (i === 0 ? data.attributes : undefined) ?? statsFor(m.species, s) })),
    nickname: data.nickname ?? "", observed: data.observedFeatures ?? "", quality: data.identificationQuality ?? "low", agreement: data.agreement, tier: data.tierUsed ?? "unknown", seed: s,
  };
}

/** Kinds a player can choose themselves. Families only, so a guess can't claim a black widow. */
const NOT_OFFERED = new Set(["Sicariidae", "Atracidae", "Actinopodidae", "Ctenidae", "Desidae", "Coelotidae", "Trachelidae", "Miturgidae", "Zoropsidae", "Ctenizidae", "Mimetidae", "Dysderidae", "Segestriidae", "Selenopidae", "Corinnidae", "Dolomedidae", "Antrodiaetidae"]);
export const KINDS = [...new Map(Object.entries(FAMILY_COMMON).filter(([f]) => !NOT_OFFERED.has(f)).map(([family, name]) => [name, { name, label: `${family} sp. (${name})` }])).values()].sort((a, b) => a.name.localeCompare(b.name));
