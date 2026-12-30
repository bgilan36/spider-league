/**
 * Attribute engine: turns a species (or genus, or family) into six game attributes.
 *
 * Every number comes from how that spider actually lives:
 *   hit_points  body length and build
 *   damage      fang size plus venom
 *   speed       how it hunts
 *   defense     armour and bulk
 *   venom       medical significance to people
 *   webcraft    what kind of web it builds, if any
 *
 * The same species always lands in the same range. A photo adds a small, fixed
 * variation of its own, so uploading it again can't re-roll the result.
 * Pure and shared by the edge functions and the web app.
 */
import { SPECIES_TRAITS } from "./species-traits.ts";

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

export interface Attributes {
  hit_points: number;
  damage: number;
  speed: number;
  defense: number;
  venom: number;
  webcraft: number;
}
export const ATTRIBUTE_KEYS = ["hit_points", "damage", "speed", "defense", "venom", "webcraft"] as const;

export type MatchLevel = "species" | "genus" | "family" | "unknown";

/** len: adult female body length in mm. ven: 0-100. hp/fang/def: build adjustments. spd/web: 0-100. */
export interface Traits { len: number; ven: number; spd: number; web: number; def: number; hp?: number; fang?: number; }

const f = (len: number, ven: number, spd: number, web: number, def: number, hp = 0, fang = 0): Traits => ({ len, ven, spd, web, def, hp, fang });

/** How each family is built and hunts. Covers the families people actually photograph, worldwide. */
export const FAMILY_TRAITS: Record<string, Traits> = {
  // Orb weavers and their relatives: slow on the ground, superb webs
  Araneidae: f(12, 14, 40, 87, 56, 3),
  Nephilidae: f(28, 24, 40, 97, 58, 2),
  Tetragnathidae: f(9, 8, 52, 80, 42, -4, 4),
  Uloboridae: f(4, 1, 38, 86, 40),
  Theridiosomatidae: f(2.5, 2, 40, 78, 34),
  Deinopidae: f(20, 10, 60, 84, 44, -4),
  // Tangle, sheet and funnel webs
  Theridiidae: f(6, 14, 45, 66, 46, 3),
  Linyphiidae: f(4, 5, 46, 74, 38),
  Pholcidae: f(8, 9, 57, 67, 38, -10, -2),
  Agelenidae: f(13, 16, 74, 72, 50, 4, 5),
  Coelotidae: f(12, 12, 58, 62, 52, 4, 8),
  Desidae: f(13, 18, 50, 66, 52, 6, 6),
  Amaurobiidae: f(12, 14, 46, 64, 54, 6, 8),
  Dictynidae: f(3, 5, 44, 64, 38),
  Filistatidae: f(14, 13, 52, 74, 50, 4, 2),
  Segestriidae: f(13, 20, 62, 56, 54, 6, 12),
  Eresidae: f(14, 16, 34, 64, 66, 10, 12),
  Titanoecidae: f(6, 8, 48, 60, 46),
  Hersiliidae: f(9, 8, 88, 34, 42, -4),
  // Runners and wanderers
  Lycosidae: f(18, 24, 82, 26, 58, 12, 13),
  Pisauridae: f(15, 16, 82, 34, 50, 4, 6),
  Dolomedidae: f(20, 24, 80, 32, 56, 6, 10),
  Ctenidae: f(28, 55, 80, 14, 62, 14, 18),
  Zoropsidae: f(16, 20, 72, 24, 54, 8, 10),
  Zoridae: f(8, 14, 76, 16, 46, 2, 5),
  Miturgidae: f(14, 22, 76, 20, 52, 6, 9),
  Oxyopidae: f(9, 14, 84, 18, 50, 0, 4),
  Sparassidae: f(25, 26, 95, 12, 56, 10, 12),
  Selenopidae: f(11, 10, 97, 10, 48, 0, 4),
  Philodromidae: f(7, 8, 92, 14, 42, 0, 2),
  Gnaphosidae: f(11, 15, 78, 20, 54, 4, 10),
  Trochanteriidae: f(12, 12, 76, 12, 62, 2, 6),
  Lamponidae: f(15, 26, 70, 12, 58, 6, 10),
  Corinnidae: f(8, 10, 82, 14, 52, 0, 5),
  Trachelidae: f(8, 15, 58, 16, 54, 2, 10),
  Clubionidae: f(8, 14, 70, 20, 46, 2, 8),
  Cheiracanthiidae: f(8, 38, 72, 22, 44, 3, 12),
  Anyphaenidae: f(6, 8, 78, 14, 40, 0, 4),
  Zodariidae: f(9, 16, 74, 10, 52, 0, 4),
  // Ambushers and specialists
  Thomisidae: f(7.5, 13, 36, 12, 72, 3, 16),
  Salticidae: f(8, 10, 90, 22, 52, 5, 14),
  Dysderidae: f(13, 20, 55, 24, 58, 4, 26),
  Scytodidae: f(5, 18, 32, 40, 38, -2, 4),
  Mimetidae: f(5, 22, 46, 14, 42, 0, 6),
  Sicariidae: f(10, 88, 54, 34, 42, 0, 4),
  // Mygalomorphs: heavy, armoured, enormous fangs
  Theraphosidae: f(55, 24, 44, 30, 78, 18, 30),
  Halonoproctidae: f(25, 24, 34, 48, 80, 14, 28),
  Ctenizidae: f(25, 24, 34, 48, 80, 14, 28),
  Antrodiaetidae: f(15, 22, 36, 48, 72, 12, 24),
  Atypidae: f(18, 24, 30, 58, 70, 10, 32),
  Idiopidae: f(24, 26, 34, 46, 78, 14, 28),
  Actinopodidae: f(22, 78, 36, 40, 80, 14, 34),
  Atracidae: f(28, 100, 50, 56, 74, 12, 30),
  Hexathelidae: f(25, 50, 46, 60, 70, 12, 28),
  Porrhothelidae: f(25, 34, 44, 60, 68, 12, 28),
  Dipluridae: f(18, 24, 58, 66, 58, 6, 20),
  Barychelidae: f(20, 22, 44, 34, 70, 12, 26),
  Nemesiidae: f(22, 24, 44, 40, 70, 12, 26),
  Euctenizidae: f(20, 22, 36, 46, 76, 14, 26),
  Cyrtaucheniidae: f(20, 22, 36, 46, 76, 14, 26),
  Euagridae: f(14, 22, 60, 64, 56, 6, 18),
  // Small or seldom seen, but our identifier can name them
  Oecobiidae: f(2.5, 3, 84, 50, 40),
  Phrurolithidae: f(3, 6, 88, 14, 46, 0, 4),
  Hahniidae: f(3, 4, 52, 62, 40),
  Cybaeidae: f(9, 10, 54, 56, 48, 4, 6),
  Hypochilidae: f(10, 9, 50, 72, 40, -6),
  Plectreuridae: f(10, 14, 46, 50, 60, 8, 12),
  Diguetidae: f(8, 10, 54, 72, 42, -2, 2),
  Caponiidae: f(8, 10, 80, 10, 46, 0, 4),
  Oonopidae: f(2, 3, 78, 12, 54),
  Nesticidae: f(5, 6, 48, 66, 40),
  Leptonetidae: f(2, 2, 52, 62, 40),
  Homalonychidae: f(9, 12, 40, 10, 60, 4, 10),
  Liocranidae: f(7, 10, 80, 14, 48, 0, 6),
  Trechaleidae: f(18, 20, 84, 20, 52, 6, 10),
};

/** Genera that differ from their family in ways a player would notice. */
export const GENUS_TRAITS: Record<string, Partial<Traits> & { family: string }> = {
  Latrodectus: { family: "Theridiidae", len: 11, ven: 95, spd: 42, web: 74, def: 52, hp: 8, fang: 6 },
  Steatoda: { family: "Theridiidae", len: 8.5, ven: 30, web: 70, def: 48, hp: 4, fang: 4 },
  Parasteatoda: { family: "Theridiidae", len: 6 },
  Argyrodes: { family: "Theridiidae", len: 3.3, web: 30, spd: 60, ven: 5 },
  Loxosceles: { family: "Sicariidae", len: 10, ven: 90 },
  Sicarius: { family: "Sicariidae", len: 17, ven: 92, spd: 40, web: 8, def: 66, hp: 8 },
  Hexophthalma: { family: "Sicariidae", len: 17, ven: 98, spd: 40, web: 8, def: 66, hp: 8 },
  Atrax: { family: "Atracidae", len: 28, ven: 100 },
  Hadronyche: { family: "Atracidae", len: 32, ven: 98 },
  Missulena: { family: "Actinopodidae", len: 20, ven: 78 },
  Phoneutria: { family: "Ctenidae", len: 38, ven: 98, spd: 86, fang: 24 },
  Cupiennius: { family: "Ctenidae", len: 32, ven: 26 },
  Argiope: { family: "Araneidae", len: 19, ven: 16, web: 92, def: 64, hp: 5 },
  Araneus: { family: "Araneidae", len: 15, ven: 17, def: 60, hp: 6 },
  Gasteracantha: { family: "Araneidae", len: 9, def: 90, spd: 28, web: 85 },
  Micrathena: { family: "Araneidae", len: 8, def: 86, spd: 30, web: 85 },
  Mastophora: { family: "Araneidae", len: 11, spd: 20, web: 62, def: 58 },
  Cyrtophora: { family: "Araneidae", len: 12, web: 92 },
  Cyclosa: { family: "Araneidae", len: 4.5, ven: 5, def: 48 },
  Trichonephila: { family: "Nephilidae", len: 28 },
  Nephila: { family: "Nephilidae", len: 40 },
  Nephilingis: { family: "Nephilidae", len: 24 },
  Pholcus: { family: "Pholcidae", len: 8.5 },
  Eratigena: { family: "Agelenidae", len: 14, ven: 20, spd: 84 },
  Tegenaria: { family: "Agelenidae", len: 10, ven: 11 },
  Agelenopsis: { family: "Agelenidae", len: 16, spd: 80 },
  Hogna: { family: "Lycosidae", len: 22, ven: 28, hp: 14, def: 62 },
  Tigrosa: { family: "Lycosidae", len: 21, ven: 26, hp: 14, def: 62 },
  Lycosa: { family: "Lycosidae", len: 26, ven: 32, hp: 14, def: 64 },
  Geolycosa: { family: "Lycosidae", len: 20, spd: 70, web: 34, hp: 14, def: 64 },
  Pardosa: { family: "Lycosidae", len: 7, ven: 12, spd: 90, hp: 4, fang: 5, def: 46 },
  Pirata: { family: "Lycosidae", len: 7, ven: 10, spd: 88, hp: 4, fang: 5, def: 46 },
  Phidippus: { family: "Salticidae", len: 13, ven: 14, spd: 90, def: 58, hp: 8, fang: 18 },
  Hyllus: { family: "Salticidae", len: 15, ven: 14, def: 58, hp: 9, fang: 18 },
  Portia: { family: "Salticidae", len: 8, ven: 14, spd: 78, web: 52 },
  Salticus: { family: "Salticidae", len: 6.5, ven: 6, fang: 8 },
  Heteropoda: { family: "Sparassidae", len: 26, ven: 28 },
  Holconia: { family: "Sparassidae", len: 38, ven: 28 },
  Peucetia: { family: "Oxyopidae", len: 18, ven: 20, spd: 78, fang: 6, hp: 2 },
  Dysdera: { family: "Dysderidae", len: 13 },
  Lampona: { family: "Lamponidae", len: 15 },
  Badumna: { family: "Desidae", len: 14, ven: 24 },
  Segestria: { family: "Segestriidae", len: 18, ven: 26 },
  Theraphosa: { family: "Theraphosidae", len: 100, ven: 26, spd: 46, fang: 36, def: 86 },
  Brachypelma: { family: "Theraphosidae", len: 65, ven: 18, spd: 36, def: 82 },
  Grammostola: { family: "Theraphosidae", len: 60, ven: 18, spd: 34, def: 82 },
  Aphonopelma: { family: "Theraphosidae", len: 55, ven: 20, spd: 38, def: 80 },
  Avicularia: { family: "Theraphosidae", len: 50, ven: 16, spd: 62, web: 46, def: 66 },
  Caribena: { family: "Theraphosidae", len: 50, ven: 16, spd: 66, web: 48, def: 66 },
  Poecilotheria: { family: "Theraphosidae", len: 65, ven: 58, spd: 82, web: 34, def: 72 },
  Pterinochilus: { family: "Theraphosidae", len: 50, ven: 52, spd: 74, web: 60, def: 70 },
};

const UNKNOWN: Traits = f(10, 16, 56, 46, 50, 3, 5);

/** Everyday names people type, longest match first. */
const COMMON_NAMES: [RegExp, string][] = [
  [/false (black )?widow|cupboard spider/, "Steatoda"],
  [/widow|redback|katipo/, "Latrodectus"],
  [/recluse|violin spider|fiddleback/, "Loxosceles"],
  [/sydney funnel/, "Atrax"],
  [/funnel[- ]?web/, "Atracidae"],
  [/funnel weaver|grass spider/, "Agelenopsis"],
  [/hobo|giant house/, "Eratigena"],
  [/brazilian wandering|banana spider phoneutria/, "Phoneutria"],
  [/southern house|crevice weaver/, "Filistatidae"],
  [/house spider|cobweb|comb[- ]foot/, "Parasteatoda"],
  [/cellar|daddy[- ]?long|vibrating/, "Pholcidae"],
  [/joro|golden silk|golden orb/, "Trichonephila"],
  [/garden spider|argiope|writing spider|st\.? andrew/, "Argiope"],
  [/spiny|micrathena/, "Micrathena"],
  [/orb[- ]?weav|barn spider|cross spider/, "Araneidae"],
  [/tarantula|bird[- ]?eater/, "Theraphosidae"],
  [/trapdoor/, "Halonoproctidae"],
  [/purseweb/, "Atypidae"],
  [/wolf spider/, "Lycosidae"],
  [/fishing spider|raft spider/, "Dolomedidae"],
  [/nursery web/, "Pisauridae"],
  [/jump/, "Salticidae"],
  [/running crab/, "Philodromidae"],
  [/giant crab|huntsman/, "Sparassidae"],
  [/crab spider/, "Thomisidae"],
  [/lynx/, "Oxyopidae"],
  [/yellow sac/, "Cheiracanthiidae"],
  [/sac spider/, "Clubionidae"],
  [/ground spider|parson/, "Gnaphosidae"],
  [/woodlouse/, "Dysdera"],
  [/spitting/, "Scytodidae"],
  [/long[- ]?jawed/, "Tetragnathidae"],
  [/sheet[- ]?web|money spider/, "Linyphiidae"],
  [/white[- ]?tail/, "Lampona"],
  [/ogre|net[- ]?cast/, "Deinopidae"],
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

export interface Resolved { traits: Traits; level: MatchLevel; family: string | null; genus: string | null; }

/**
 * Finds the closest thing we know about a label such as
 * "Araneus diadematus (Garden Orb Weaver)", "Steatoda sp.", "Lycosidae family" or "wolf spider".
 */
export function resolveTraits(label: string, familyHint?: string | null): Resolved {
  const text = (label ?? "").trim();
  const [first = "", second = ""] = text.replace(/[()]/g, " ").split(/\s+/);
  const genus = cap(first);
  const family = Object.keys(FAMILY_TRAITS).find((k) => new RegExp(`\\b${k}\\b`, "i").test(text));

  const genusRow = has(GENUS_TRAITS, genus) ? GENUS_TRAITS[genus] : null;
  const speciesKey = `${genus} ${second.toLowerCase()}`;
  const row = has(SPECIES_TRAITS, speciesKey) ? SPECIES_TRAITS[speciesKey] : null;
  const fam = genusRow?.family ?? row?.[2] ?? family ?? (familyHint && has(FAMILY_TRAITS, familyHint) ? familyHint : null);

  if (row || genusRow) {
    const base = FAMILY_TRAITS[fam ?? ""] ?? UNKNOWN;
    const { family: _f, ...own } = genusRow ?? { family: "" };
    const traits: Traits = { ...base, ...own };
    // A species we know by name uses its own size and venom.
    if (row) { traits.len = row[0]; traits.ven = row[1]; }
    return { traits, level: row && second.toLowerCase() !== "sp." ? "species" : "genus", family: fam, genus };
  }
  // Any other named genus still gets its family's build.
  if (fam && !genus.endsWith("idae") && /^[A-Z][a-z]{3,}$/.test(genus) && /^[a-z]{3,}$|^sp\.?$/.test(second)) {
    return { traits: FAMILY_TRAITS[fam], level: /^sp\.?$/.test(second) ? "genus" : "species", family: fam, genus };
  }
  if (fam) return { traits: FAMILY_TRAITS[fam], level: "family", family: fam, genus: null };

  const lower = text.toLowerCase();
  const hit = COMMON_NAMES.find(([re]) => re.test(lower));
  if (hit) return { ...resolveTraits(hit[1].endsWith("idae") ? hit[1] : `${hit[1]} sp.`), level: "family" };
  return { traits: UNKNOWN, level: "unknown", family: null, genus: null };
}

const clamp = (n: number) => Math.max(1, Math.min(100, Math.round(n)));

/** The species' typical attributes, before individual variation. */
export function baseAttributes(t: Traits): Attributes {
  const size = Math.log10(Math.max(1, t.len));
  return {
    hit_points: clamp(22 + 30 * size + (t.hp ?? 0)),
    damage: clamp(12 + 16 * size + (t.fang ?? 0) + 0.42 * t.ven),
    speed: clamp(t.spd),
    defense: clamp(t.def + 8 * Math.log10(Math.max(1, t.len) / 10)),
    venom: clamp(t.ven),
    webcraft: clamp(t.web),
  };
}

function seededRng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h |= 0; h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Largest difference between two spiders of the same species, either way, on any one attribute. */
export const INDIVIDUAL_VARIATION = 4;

/** Attributes for one individual. `seed` should identify the photo (its hash). */
export function buildAttributes(label: string, seed: string, familyHint?: string | null): Attributes & { power_score: number; level: MatchLevel; family: string | null } {
  const { traits, level, family } = resolveTraits(label, familyHint);
  const base = baseAttributes(traits);
  const rng = seededRng(`attributes:${seed}`);
  const out = { ...base };
  for (const k of ATTRIBUTE_KEYS) {
    const wiggle = Math.round((rng() * 2 - 1) * INDIVIDUAL_VARIATION);
    // A harmless spider must not drift into looking venomous.
    out[k] = clamp(base[k] + (k === "venom" && base.venom < 20 ? Math.round(wiggle / 2) : wiggle));
  }
  return { ...out, power_score: powerOf(out), level, family };
}

/** Power is the six attributes added together. Nothing hidden. */
export function powerOf(a: Attributes): number {
  return ATTRIBUTE_KEYS.reduce((sum, k) => sum + a[k], 0);
}

/** Matches the database's rarity thresholds; the database has the final say when a spider is saved. */
export function rarityOf(power: number): "COMMON" | "UNCOMMON" | "RARE" | "EPIC" | "LEGENDARY" {
  return power >= 453 ? "LEGENDARY" : power >= 368 ? "EPIC" : power >= 323 ? "RARE" : power >= 300 ? "UNCOMMON" : "COMMON";
}
