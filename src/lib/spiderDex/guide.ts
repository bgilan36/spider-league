import { kindName, splitSpecies } from "../species.js";
import { SPECIES_DEX, matchSpeciesSlug } from "./species.ts";
import type { SpeciesReference } from "./useSpeciesReference";

export interface Catch { id: string; nickname: string; species: string; image_url: string; power_score: number; created_at: string | null }

/** One species in the field guide, with the player's own catches of it. */
export interface GuideEntry {
  slug: string;
  name: string;
  /** Null for a find that isn't in the guide, such as one only known to family. */
  species: SpeciesReference | null;
  /** On the common list: the goal to complete. */
  common: boolean;
  /** Strongest first. */
  catches: Catch[];
}

const COMMON = new Set(SPECIES_DEX.map((s) => s.slug));
export const COMMON_TOTAL = COMMON.size;

export type Bite = "harmless" | "mild" | "dangerous";
/** The reference data uses minimal, low, moderate, high and extreme. */
export function biteOf(danger: string): Bite {
  return /extreme|high/i.test(danger) ? "dangerous" : /moderate|low/i.test(danger) ? "mild" : "harmless";
}

const newest = (e: GuideEntry) => e.catches.reduce((t, c) => ((c.created_at ?? "") > t ? c.created_at! : t), "");

/** Files every catch under its species. Found ones come first, then the common ones still to find, then the rest. */
export function buildGuide(library: SpeciesReference[], catches: Catch[]) {
  const bySlug = new Map(library.map((s) => [s.slug, s]));
  const byLatin = new Map(library.map((s) => [s.scientific_name.toLowerCase(), s.slug]));
  const byName = new Map(library.map((s) => [kindName(s.common_name).toLowerCase(), s.slug]));
  const filed = new Map<string, Catch[]>();
  const others = new Map<string, GuideEntry>();

  for (const c of [...catches].sort((a, b) => b.power_score - a.power_score)) {
    const label = c.species ?? "", name = splitSpecies(label);
    const known = matchSpeciesSlug(label);
    const slug = byLatin.get(label.split("(")[0].trim().toLowerCase()) ?? (known && bySlug.has(known) ? known : undefined) ?? byName.get(name.common.toLowerCase());
    if (slug) { filed.set(slug, [...(filed.get(slug) ?? []), c]); continue; }
    const key = `other:${(name.scientific || name.common).toLowerCase()}`;
    const entry = others.get(key) ?? { slug: key, name: name.common, species: null, common: false, catches: [] };
    entry.catches.push(c);
    others.set(key, entry);
  }

  const entries = library.map((s): GuideEntry => ({ slug: s.slug, name: kindName(s.common_name), species: s, common: COMMON.has(s.slug), catches: filed.get(s.slug) ?? [] }));
  const rank = (e: GuideEntry) => (e.catches.length ? 0 : e.common ? 1 : 2);
  entries.sort((a, b) => rank(a) - rank(b) || (a.catches.length ? newest(b).localeCompare(newest(a)) : 0) || a.name.localeCompare(b.name));
  return {
    entries,
    others: [...others.values()].sort((a, b) => newest(b).localeCompare(newest(a))),
    found: entries.filter((e) => e.catches.length).length,
    commonFound: entries.filter((e) => e.common && e.catches.length).length,
  };
}
