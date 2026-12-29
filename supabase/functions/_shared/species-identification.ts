/**
 * Pure logic for turning one or two AI readings of a photo into an honest answer.
 * Two readings that agree on the species get the species. Readings that only agree
 * on the genus or family get the genus or family. Nothing is forced to a species.
 */
import { FAMILY_TRAITS } from "./spider-attributes.ts";

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

export type Rank = "species" | "genus" | "family";
export interface Candidate {
  scientificName: string;
  commonName: string;
  genus: string;
  family: string;
  rank: Rank;
  confidence: number;
  evidence: string;
}
export interface Reading {
  isSpider: boolean;
  observedFeatures: string;
  imageQuality: "clear" | "limited" | "poor";
  candidates: Candidate[];
}
export interface Verdict {
  outcome: "identified" | "not_spider" | "disagree" | "unclear" | "unreadable";
  level: Rank | "unknown";
  scientificName: string;
  commonName: string;
  family: string;
  confidence: number;
  agreement: "both" | "single" | "genus" | "family";
  candidates: Candidate[];
  observedFeatures: string;
  imageQuality: Reading["imageQuality"];
}

/** A lone reading needs at least this much confidence before we name a species or a genus. */
export const SPECIES_MIN = 70;
export const GENUS_MIN = 55;
/** Below this, a lone reading isn't even sure of the family, so we say the photo is unclear. */
export const FAMILY_MIN = 40;

/** Plain names for the families, used when we can't go further than the family. */
export const FAMILY_COMMON: Record<string, string> = {
  Araneidae: "Orb weaver", Nephilidae: "Golden orb weaver", Tetragnathidae: "Long-jawed orb weaver", Uloboridae: "Hackled orb weaver",
  Deinopidae: "Net-casting spider", Theridiidae: "Cobweb spider", Linyphiidae: "Sheetweb weaver", Pholcidae: "Cellar spider",
  Agelenidae: "Funnel weaver", Coelotidae: "Sheetweb spider", Desidae: "Intertidal spider", Amaurobiidae: "Lace weaver", Dictynidae: "Mesh weaver",
  Filistatidae: "Crevice weaver", Segestriidae: "Tube-dwelling spider", Lycosidae: "Wolf spider", Pisauridae: "Nursery web spider",
  Dolomedidae: "Fishing spider", Ctenidae: "Wandering spider", Zoropsidae: "False wolf spider", Miturgidae: "Prowling spider",
  Oxyopidae: "Lynx spider", Sparassidae: "Huntsman spider", Selenopidae: "Wall crab spider", Philodromidae: "Running crab spider",
  Gnaphosidae: "Ground spider", Corinnidae: "Corinnid sac spider", Trachelidae: "Ground sac spider", Clubionidae: "Sac spider",
  Cheiracanthiidae: "Yellow sac spider", Anyphaenidae: "Ghost spider", Thomisidae: "Crab spider", Salticidae: "Jumping spider",
  Dysderidae: "Woodlouse hunter", Scytodidae: "Spitting spider", Mimetidae: "Pirate spider", Sicariidae: "Recluse spider",
  Theraphosidae: "Tarantula", Halonoproctidae: "Trapdoor spider", Ctenizidae: "Trapdoor spider", Antrodiaetidae: "Folding-door spider",
  Atypidae: "Purseweb spider", Atracidae: "Australian funnel-web spider", Actinopodidae: "Mouse spider",
};

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : "");
const sentence = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

/** Accepts whatever the model sent and returns a clean reading, or null when it is unusable. */
export function parseReading(raw: string): Reading | null {
  let data: any;
  const cleaned = (raw ?? "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  try { data = JSON.parse(cleaned); } catch {
    const block = cleaned.match(/\{[\s\S]*\}/);
    if (!block) return null;
    try { data = JSON.parse(block[0]); } catch { return null; }
  }
  if (!data || typeof data.isSpider !== "boolean") return null;
  const candidates: Candidate[] = [];
  for (const c of Array.isArray(data.candidates) ? data.candidates.slice(0, 3) : []) {
    const words = text(c?.scientificName, 80).split(" ").filter((w) => /^[A-Za-z-]+\.?$/.test(w));
    const family = cap(text(c?.family, 40).split(" ")[0]);
    if (!/^[A-Z][a-z]+idae$/.test(family)) continue;
    const confidence = Math.max(0, Math.min(97, Math.round(Number(c?.confidence) || 0)));
    const genus = cap(text(c?.genus, 40).split(" ")[0]) || (words[0] && !/idae$/i.test(words[0]) ? cap(words[0]) : "");
    const epithet = /^[a-z][a-z-]{2,}$/i.test(words[1] ?? "") ? words[1].toLowerCase() : "";
    let rank: Rank = c?.rank === "species" ? "species" : c?.rank === "genus" ? "genus" : "family";
    if (rank === "species" && (!epithet || epithet === "spp" || !genus)) rank = genus ? "genus" : "family";
    if (rank === "genus" && !genus) rank = "family";
    candidates.push({
      scientificName: rank === "species" ? `${genus} ${epithet}` : rank === "genus" ? `${genus} sp.` : `${family} sp.`,
      commonName: (rank === "family" ? FAMILY_COMMON[family] : "") || sentence(text(c?.commonName, 60)) || FAMILY_COMMON[family] || "Spider",
      genus: rank === "family" ? "" : genus, family, rank, confidence,
      evidence: text(c?.evidence, 200),
    });
  }
  candidates.sort((a, b) => b.confidence - a.confidence);
  return {
    isSpider: data.isSpider,
    observedFeatures: text(data.observedFeatures, 400),
    imageQuality: data.imageQuality === "clear" || data.imageQuality === "poor" ? data.imageQuality : "limited",
    candidates,
  };
}

const atRank = (c: Candidate, rank: Rank, confidence: number, evidence = c.evidence): Candidate => ({
  ...c, rank, confidence, evidence,
  scientificName: rank === "species" ? c.scientificName : rank === "genus" ? `${c.genus} sp.` : `${c.family} sp.`,
  commonName: rank === "family" ? FAMILY_COMMON[c.family] ?? c.commonName : c.commonName,
  genus: rank === "family" ? "" : c.genus,
});

/** How far one reading can be trusted on its own. */
function settle(c: Candidate, quality: Reading["imageQuality"], speciesMin: number): Candidate {
  const rank: Rank = c.rank === "species" && c.confidence >= speciesMin && quality !== "poor" ? "species"
    : c.genus && c.confidence >= GENUS_MIN ? "genus" : "family";
  return rank === c.rank ? c : atRank(c, rank, c.confidence);
}

function unique(list: Candidate[]): Candidate[] {
  const seen = new Map<string, Candidate>();
  for (const c of list) {
    const old = seen.get(c.scientificName);
    if (!old || c.confidence > old.confidence) seen.set(c.scientificName, c);
  }
  return [...seen.values()];
}

/**
 * Combines readings. `disagree` means the two readings don't even share a family,
 * so a tie-breaker is worth asking for. Pass `final` to accept the best answer anyway.
 */
export function combineReadings(readings: Reading[], final = false, speciesMin = SPECIES_MIN): Verdict {
  const usable = readings.filter((r) => r.isSpider && r.candidates.length > 0);
  const no = readings.filter((r) => !r.isSpider).length;
  const blank = { level: "unknown" as const, scientificName: "", commonName: "", family: "", confidence: 0, agreement: "single" as const, candidates: [], observedFeatures: readings[0]?.observedFeatures ?? "", imageQuality: readings[0]?.imageQuality ?? "limited" as const };
  if (!usable.length) return { ...blank, outcome: no > 0 && no === readings.length ? "not_spider" : no > 0 && !final ? "disagree" : no > 0 ? "not_spider" : "unreadable" };
  if (no > 0 && !final) return { ...blank, outcome: "disagree", candidates: unique(usable.flatMap((r) => r.candidates)).slice(0, 4) };

  const quality = usable.some((r) => r.imageQuality === "clear") ? "clear" : usable[0].imageQuality;
  const observed = usable.map((r) => r.observedFeatures).find(Boolean) ?? "";
  const done = (top: Candidate, agreement: Verdict["agreement"], rest: Candidate[]): Verdict => ({
    outcome: "identified", level: top.rank, scientificName: top.scientificName, commonName: top.commonName, family: top.family,
    confidence: top.confidence, agreement, observedFeatures: observed, imageQuality: quality,
    candidates: unique([top, ...rest]).slice(0, 4),
  });
  const all = unique(usable.flatMap((r) => r.candidates)).sort((a, b) => b.confidence - a.confidence);
  const unclear: Verdict = { ...blank, outcome: "unclear", observedFeatures: observed, imageQuality: quality };
  if (usable.length === 1 && usable[0].candidates[0].confidence < FAMILY_MIN) return unclear;
  if (usable.length === 1) return done(settle(usable[0].candidates[0], usable[0].imageQuality, speciesMin), "single", all);

  const [a, b] = [usable[0].candidates[0], usable[1].candidates[0]];
  const mean = Math.round((a.confidence + b.confidence) / 2);
  if (a.rank === "species" && b.rank === "species" && a.scientificName === b.scientificName) return done({ ...a, confidence: Math.max(mean, 60) }, "both", all);
  if (a.genus && a.genus === b.genus) {
    // One reading named the species and the other stopped at the genus: accept a confident species.
    const named = [a, b].find((c) => c.rank === "species" && c.confidence >= 85 && [a, b].some((o) => o !== c && o.rank === "genus"));
    if (named && quality !== "poor") return done(named, "genus", all);
    return done(atRank(a.confidence >= b.confidence ? a : b, "genus", mean, "Both readings agree on the genus. The photo doesn't separate the species."), "genus", all);
  }
  if (a.family === b.family) return done(atRank(a, "family", mean, "Both readings agree on the family. The photo doesn't show enough to go further."), "family", all);
  if (final && all[0].confidence < FAMILY_MIN) return unclear;
  if (final) return done(settle(all[0], quality, speciesMin), "single", all.slice(1));
  return { ...blank, outcome: "disagree", candidates: all.slice(0, 4), observedFeatures: observed, imageQuality: quality };
}

const GIVEAWAY = new RegExp(`idae\\b|widow|recluse|${[...new Set(Object.values(FAMILY_COMMON).map((n) => n.toLowerCase().replace(/ spider$/, "").replace(/ /g, "[ -]?")))].join("|")}`, "i");

/** Up to three things one reading noticed, for a waiting player. Leaves out anything that names a kind of spider. */
export function cluesFrom(reading: Reading): string[] {
  return reading.observedFeatures.split(/[;.\n]+/).map((c) => sentence(c.trim()))
    .filter((c) => c.length >= 6 && c.length <= 90 && !GIVEAWAY.test(c) && !reading.candidates.some((k) => k.genus && c.toLowerCase().includes(k.genus.toLowerCase())))
    .slice(0, 3);
}

/** "Kukulcania hibernalis (Southern house spider)" */
export function speciesLabel(c: Pick<Candidate, "scientificName" | "commonName">): string {
  return `${c.scientificName} (${c.commonName})`;
}

export function knownFamily(family: string): boolean {
  return has(FAMILY_TRAITS, family);
}

export function formatLocation(location?: { latitude?: number; longitude?: number; name?: string } | null): string {
  const parts: string[] = [];
  if (Number.isFinite(location?.latitude) && Number.isFinite(location?.longitude)) {
    parts.push(`approx coords ${location?.latitude?.toFixed(1)}, ${location?.longitude?.toFixed(1)}`);
  }
  if (location?.name) parts.push(location.name);
  return parts.join(", ") || "Unknown. Do not assume a country or region.";
}
