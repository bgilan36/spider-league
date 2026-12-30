/**
 * Saving a catch. The server decides what a spider is and how strong it is:
 * a player only says which of our answers they agree with, and what to call it.
 * Pure, so the rules can be tested without a database.
 */
import { buildAttributes, rarityOf, ATTRIBUTE_KEYS, type Attributes } from "./spider-attributes.ts";
import { FAMILY_COMMON } from "./species-identification.ts";
import { getDexSpecies, matchSpeciesSlug } from "./species-dex.ts";

export type Stats = Attributes & { power_score: number; rarity: string };
export interface Choice { species: string; attributes: Stats }

/** One look at one photo, kept on the server until the player saves the spider. */
export interface Find {
  id: string;
  seed: string;
  status: "identified" | "unclear" | "unavailable";
  choices: Choice[];
  created_at: string;
  spider_id: string | null;
}

/** Long enough to finish on the bus home, short enough that nobody hoards them. */
export const FIND_HOURS = 24;

/** Kinds a player can choose themselves when we couldn't. Families only, so a guess can't claim a black widow. */
const NOT_OFFERED = new Set(["Sicariidae", "Atracidae", "Actinopodidae", "Ctenidae", "Desidae", "Coelotidae", "Trachelidae", "Miturgidae", "Zoropsidae", "Ctenizidae", "Mimetidae", "Dysderidae", "Segestriidae", "Selenopidae", "Corinnidae", "Dolomedidae", "Antrodiaetidae"]);
export const KINDS = [...new Map(Object.entries(FAMILY_COMMON).filter(([f]) => !NOT_OFFERED.has(f)).map(([family, name]) => [name, { name, label: `${family} sp. (${name})` }])).values()].sort((a, b) => a.name.localeCompare(b.name));

export function statsFor(label: string, seed: string): Stats {
  const { level: _l, family: _f, ...a } = buildAttributes(label, seed);
  return { ...a, rarity: rarityOf(a.power_score) };
}

export type Refusal = { error: string; code: "BAD_REQUEST" | "LOOK_AGAIN" };
const LOOK_AGAIN: Refusal = { error: "We need to look at this photo again before you can add it.", code: "LOOK_AGAIN" };

/** What gets saved: one of our own answers, or a kind the player named because we had none. */
export function settle(find: Find | null, pick: { choice?: unknown; kind?: unknown }, photoHash: string, now = Date.now()): Choice | Refusal {
  if (!find || now - new Date(find.created_at).getTime() > FIND_HOURS * 3600_000) return LOOK_AGAIN;
  if (find.status === "identified") {
    const c = Number.isInteger(pick.choice) ? find.choices[pick.choice as number] : undefined;
    if (!c?.species || ATTRIBUTE_KEYS.some((k) => !(c.attributes?.[k] >= 1 && c.attributes[k] <= 100))) return { error: "Choose one of the answers.", code: "BAD_REQUEST" };
    return c;
  }
  const kind = KINDS.find((k) => k.label === pick.kind);
  if (!kind) return { error: "Choose a kind of spider.", code: "BAD_REQUEST" };
  return { species: kind.label, attributes: statsFor(kind.label, photoHash) };
}

export interface Place { latitude: number | null; longitude: number | null; name: string | null; accuracy: number | null }

/** A usable place, or none at all. A bad one never stops a spider from being saved. */
export function cleanPlace(p: any): Place {
  const num = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= max ? v : null);
  const latitude = num(p?.latitude, 90), longitude = num(p?.longitude, 180);
  const both = latitude !== null && longitude !== null;
  const name = typeof p?.name === "string" ? p.name.trim().slice(0, 250) || null : null;
  return { latitude: both ? latitude : null, longitude: both ? longitude : null, name, accuracy: both ? num(p?.accuracy, 1e7) : null };
}

/** How this species is filed in the player's collection. */
export function speciesEntry(label: string): { slug: string; name: string } {
  const slug = matchSpeciesSlug(label);
  const common = label.match(/\((.+)\)\s*$/)?.[1]?.replace(/\s*\(.*$/, "") ?? label;
  return { slug: slug ?? label.toLowerCase().replace(/\s+/g, "_"), name: (slug && getDexSpecies(slug)?.commonName) || common };
}
