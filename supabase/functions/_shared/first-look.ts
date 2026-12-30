/**
 * Decides what our own identifier's look at a photo is worth.
 *
 * It says how likely each species, genus and family is. On 174 US photos with confirmed names (December 2026)
 * these rules named a species 88 times and were right every time, and stopped at the genus 51 times and were right 47.
 * About 1 photo in 8 needed a second opinion. Spiders from abroad with no place given are harder: 5 of 7 species right.
 */
import type { Candidate, Rank, Reading, Verdict } from "./species-identification.ts";
import { FAMILY_MIN } from "./species-identification.ts";
import type { Look, View } from "./bioclip.ts";
import { commonName, familyOf, genusOf, sameFamily, spelling, stem } from "./spider-names.ts";

export type Place = "us" | "elsewhere" | "unknown";

const GENUS_SURE = 0.7;
const FAMILY_SURE = 0.8;
const WORLD_SURE = 0.8;
/** How much a photo has to look like some spider rather than any other living thing before we stop asking whether it is one. */
const SPIDER_SURE = 0.5;
/** Harvestmen, sun spiders, insects and other animals all scored under 0.003 in testing. The lowest real spider scored 0.045. */
const NO_SPIDER = 0.01;
/** Spiders whose bite can be serious. We want to be surer before naming one, and never brush one aside. */
const SERIOUS = new Set(["Latrodectus", "Loxosceles", "Sicarius", "Hexophthalma", "Phoneutria", "Atrax", "Hadronyche", "Missulena"]);
const SERIOUS_SURE = 0.85;
const SERIOUS_HINT = 0.25;

const percent = (p: number) => Math.max(0, Math.min(97, Math.round(p * 100)));

/**
 * Which list of spiders to go by. Most photos carry no place and most players are in the US, so that list comes first.
 * But without a place the worldwide list has to back it up, or a spider from abroad gets the name of its American cousin:
 * `torn` means the two lists point at different genera and nothing says which applies, `cousins` that they only differ on the species.
 */
export function viewFor(look: Look, place: Place): { view: View; torn: boolean; cousins: boolean } {
  const plain = { torn: false, cousins: false };
  if (place === "elsewhere") return { view: look.world, ...plain };
  if (place === "us") return { view: look.us, ...plain };
  const [here, anywhere] = [look.us.species[0], look.world.species[0]];
  if (look.us.genus.name !== look.world.genus.name) return look.world.genus.p >= GENUS_SURE ? { view: look.world, ...plain } : { view: look.us, torn: true, cousins: false };
  if (stem(here.name) === stem(anywhere.name)) return { view: look.us, ...plain };
  return anywhere.p >= WORLD_SURE ? { view: look.world, ...plain } : { view: look.us, torn: false, cousins: true };
}

function candidate(rank: Rank, name: string, given: string, p: number, common = ""): Candidate {
  const family = rank === "family" ? given : familyOf(name, given);
  const sci = rank === "species" ? spelling(name) : `${name} sp.`;
  return { scientificName: sci, commonName: commonName(rank, sci, family, common), genus: rank === "family" ? "" : genusOf(sci), family, rank, confidence: percent(p), evidence: "" };
}

const options = (view: View) => view.species.map((s) => candidate("species", s.name, s.family, s.p, s.common));

function verdictOf(top: Candidate, rest: Candidate[], agreement: Verdict["agreement"], reading?: Reading | null): Verdict {
  const seen = new Set([top.scientificName]);
  const others = [...rest].sort((a, b) => b.confidence - a.confidence).filter((c) => !seen.has(c.scientificName) && seen.add(c.scientificName));
  return {
    outcome: "identified", level: top.rank, scientificName: top.scientificName, commonName: top.commonName, family: top.family, confidence: top.confidence, agreement,
    candidates: [top, ...others].slice(0, 4), observedFeatures: reading?.observedFeatures ?? "", imageQuality: reading?.imageQuality ?? "limited",
  };
}
const nothing = (outcome: "not_spider" | "unclear", reading?: Reading | null): Verdict => ({
  outcome, level: "unknown", scientificName: "", commonName: "", family: "", confidence: 0, agreement: "single", candidates: [],
  observedFeatures: reading?.observedFeatures ?? "", imageQuality: reading?.imageQuality ?? "limited",
});

export interface FirstAnswer { sure: boolean; why: "sure" | "not_a_spider" | "maybe_not_a_spider" | "maybe_serious" | "unsure"; verdict: Verdict }

/** Our identifier's own best answer, and whether it's good enough to give without asking anyone else. */
export function firstAnswer(look: Look, place: Place, speciesMin: number): FirstAnswer {
  if (look.spider < NO_SPIDER) return { sure: true, why: "not_a_spider", verdict: nothing("not_spider") };
  const { view, torn, cousins } = viewFor(look, place);
  const [best] = view.species;
  const need = (genus: string, usual: number) => (SERIOUS.has(genus) ? Math.max(usual, SERIOUS_SURE) : usual);
  const genusFamily = view.species.find((s) => genusOf(s.name) === view.genus.name)?.family ?? view.family.name;
  const rank: Rank | null = !torn && !cousins && best.p >= need(genusOf(best.name), speciesMin / 100) ? "species"
    : !torn && view.genus.p >= need(view.genus.name, GENUS_SURE) ? "genus"
    : view.family.p >= FAMILY_SURE ? "family" : null;
  const top = rank === "species" ? candidate("species", best.name, best.family, best.p, best.common)
    : rank === "genus" ? candidate("genus", view.genus.name, genusFamily, view.genus.p)
    : candidate("family", view.family.name, view.family.name, view.family.p);
  const verdict = rank || view.family.p * 100 >= FAMILY_MIN ? verdictOf(top, options(view), "single") : nothing("unclear");
  const serious = view.species.filter((s) => SERIOUS.has(genusOf(s.name))).reduce((sum, s) => sum + s.p, 0);
  const why = look.spider < SPIDER_SURE ? "maybe_not_a_spider"
    : serious >= SERIOUS_HINT && !(rank && rank !== "family" && SERIOUS.has(top.genus)) ? "maybe_serious"
    : rank && !torn ? "sure" : "unsure";
  return { sure: why === "sure", why, verdict };
}

/** Our answer once a second opinion is in. Null means nobody could give one. */
export function withSecondOpinion(look: Look, place: Place, speciesMin: number, reading: Reading | null): Verdict {
  const own = firstAnswer(look, place, speciesMin);
  const { view, torn, cousins } = viewFor(look, place);
  const lists = torn || cousins ? [look.us, look.world] : [view];
  if (reading && !reading.isSpider) {
    // One "no" doesn't outweigh a look that is sure it's a spider and sure what kind.
    return look.spider >= 0.9 && view.family.p >= FAMILY_SURE ? own.verdict : nothing("not_spider", reading);
  }
  const other = reading?.candidates[0];
  if (!other) return look.spider < 0.3 ? nothing("not_spider") : own.verdict;

  const rest = [...lists.flatMap(options), ...reading!.candidates];
  const both = (p: number) => Math.min(97, Math.max(60, Math.round((percent(p) + other.confidence) / 2)));
  const genusShare = (v: View, genus: string) => (v.genus.name === genus ? v.genus.p : v.species.filter((s) => genusOf(s.name) === genus).reduce((sum, s) => sum + s.p, 0));

  if (other.rank === "species" && other.confidence >= speciesMin && reading!.imageQuality !== "poor") {
    const match = lists.flatMap((v) => v.species).filter((s) => stem(s.name) === stem(other.scientificName)).sort((a, b) => b.p - a.p)[0];
    if (match && match.p >= 0.1) return verdictOf({ ...candidate("species", match.name, match.family, match.p, match.common), confidence: both(match.p), evidence: other.evidence }, rest, "both", reading);
  }
  if (other.genus) {
    const p = Math.max(...lists.map((v) => genusShare(v, other.genus)));
    if (p >= 0.15) return verdictOf({ ...candidate("genus", other.genus, other.family, p), confidence: both(p), evidence: other.evidence }, rest, "genus", reading);
  }
  if (sameFamily(other.family, view.family.name)) {
    // We were sure of the genus and only asked to be careful. The second look backs the family, so the genus stays.
    if (own.verdict.level === "species" || own.verdict.level === "genus") return verdictOf(candidate("genus", view.genus.name, view.species[0].family, view.genus.p), rest, "family", reading);
    return verdictOf({ ...candidate("family", view.family.name, view.family.name, view.family.p), confidence: both(view.family.p), evidence: other.evidence }, rest, "family", reading);
  }
  // Two different families: go no further than the family of whichever is surer.
  const ours = percent(view.family.p);
  if (Math.max(ours, other.confidence) < FAMILY_MIN) return nothing("unclear", reading);
  return ours >= other.confidence
    ? verdictOf(candidate("family", view.family.name, view.family.name, view.family.p), rest, "single", reading)
    : verdictOf({ ...candidate("family", other.family, other.family, other.confidence / 100), evidence: other.evidence }, rest, "single", reading);
}
