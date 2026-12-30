import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { Look, View } from "./bioclip.ts";
import { firstAnswer, withSecondOpinion } from "./first-look.ts";
import { parseReading, speciesLabel, type Reading } from "./species-identification.ts";
import { FAMILY_TRAITS } from "./spider-attributes.ts";
import { commonName, familyCommon, familyOf, plainCase, sameFamily } from "./spider-names.ts";

type G = [string, string, number, string?];
const view = (species: G[], genus: [string, number], family: [string, number]): View => ({
  species: species.map(([name, fam, p, common = ""]) => ({ name, family: fam, p, common })), genus: { name: genus[0], p: genus[1] }, family: { name: family[0], p: family[1] },
});
const look = (us: View, over: Partial<Look> = {}): Look => ({ spider: 0.99, nearest_other: null, us, world: us, ms: 500, first: false, ...over });
const read = (over: Record<string, unknown>): Reading => parseReading(JSON.stringify({ isSpider: true, observedFeatures: "seen", imageQuality: "clear", candidates: [], ...over }))!;
const cand = (scientificName: string, family: string, confidence: number, rank = "species") => ({ scientificName, commonName: "x", genus: scientificName.split(" ")[0], family, rank, confidence, evidence: "marks" });

const joro = look(view([["Trichonephila clavata", "Araneidae", 0.99, "Jorō spider"]], ["Trichonephila", 0.99], ["Araneidae", 0.99]));
const bold = look(view([["Phidippus audax", "Salticidae", 0.59], ["Phidippus regius", "Salticidae", 0.1]], ["Phidippus", 0.98], ["Salticidae", 1]));
const orb = look(view([["Neoscona crucifera", "Araneidae", 0.29], ["Eriophora ravilla", "Araneidae", 0.2]], ["Neoscona", 0.36], ["Araneidae", 0.99]));
const murky = look(view([["Olios giganteus", "Sparassidae", 0.22], ["Neoscona crucifera", "Araneidae", 0.19], ["Araneus diadematus", "Araneidae", 0.06]], ["Neoscona", 0.22], ["Araneidae", 0.56]));

Deno.test("sure of the species: answers alone, in the league's own words", () => {
  const a = firstAnswer(joro, "us", 70);
  assertEquals([a.sure, a.verdict.level, speciesLabel(a.verdict), a.verdict.family, a.verdict.confidence], [true, "species", "Trichonephila clavata (Jorō spider)", "Nephilidae", 97]);
});

Deno.test("sure only of the genus or family: says that and no more, with likely species as options", () => {
  const a = firstAnswer(bold, "us", 70);
  assertEquals([a.sure, a.verdict.level, speciesLabel(a.verdict)], [true, "genus", "Phidippus sp. (Jumping spider)"]);
  assertEquals(a.verdict.candidates.map((c) => c.scientificName), ["Phidippus sp.", "Phidippus audax", "Phidippus regius"]);
  const f = firstAnswer(orb, "us", 70);
  assertEquals([f.sure, speciesLabel(f.verdict)], [true, "Araneidae sp. (Orb weaver)"]);
});

Deno.test("the admin's setting decides how sure is sure enough for a species", () => {
  assertEquals(firstAnswer(bold, "us", 55).verdict.scientificName, "Phidippus audax");
  assertEquals(firstAnswer(joro, "us", 99.5).verdict.level, "genus");
});

Deno.test("asks when it isn't sure, isn't certain it's a spider, or it could be a serious one", () => {
  assertEquals(firstAnswer(murky, "us", 70).why, "unsure");
  assertEquals(firstAnswer({ ...joro, spider: 0.3 }, "us", 70).why, "maybe_not_a_spider");
  const widow = look(view([["Latrodectus hesperus", "Theridiidae", 0.35], ["Parasteatoda tepidariorum", "Theridiidae", 0.3]], ["Latrodectus", 0.4], ["Theridiidae", 0.85]));
  assertEquals(firstAnswer(widow, "us", 70).why, "maybe_serious");
  const likely = look(view([["Latrodectus hesperus", "Theridiidae", 0.75]], ["Latrodectus", 0.8], ["Theridiidae", 0.9]));
  assertEquals([firstAnswer(likely, "us", 70).why, firstAnswer(likely, "us", 70).verdict.level], ["maybe_serious", "family"]);
  const sure = look(view([["Latrodectus geometricus", "Theridiidae", 0.92]], ["Latrodectus", 0.97], ["Theridiidae", 0.97]));
  assertEquals([firstAnswer(sure, "us", 70).sure, firstAnswer(sure, "us", 70).verdict.commonName], [true, "Brown widow"]);
});

Deno.test("photos from abroad, or that look like it, use the worldwide list", () => {
  const abroad = { ...bold, world: view([["Hyllus diardi", "Salticidae", 0.9]], ["Hyllus", 0.95], ["Salticidae", 1]) };
  assertEquals(firstAnswer(abroad, "elsewhere", 70).verdict.scientificName, "Hyllus diardi");
  assertEquals(firstAnswer(abroad, "unknown", 70).verdict.scientificName, "Hyllus diardi");
  assertEquals(firstAnswer(abroad, "us", 70).verdict.scientificName, "Phidippus sp.");
  const torn = { ...bold, world: view([["Hyllus diardi", "Salticidae", 0.3]], ["Hyllus", 0.4], ["Salticidae", 0.9]) };
  assertEquals([firstAnswer(torn, "unknown", 70).sure, firstAnswer(torn, "unknown", 70).verdict.level], [false, "family"]);
  const settled = withSecondOpinion(torn, "unknown", 70, read({ candidates: [cand("Hyllus diardi", "Salticidae", 85)] }));
  assertEquals([settled.scientificName, settled.agreement], ["Hyllus diardi", "both"]);
});

Deno.test("without a place, a species needs both lists behind it", () => {
  const us = view([["Argiope radon", "Araneidae", 0.86]], ["Argiope", 0.99], ["Araneidae", 0.99]);
  const abroad = look(us, { world: view([["Argiope protensa", "Araneidae", 0.97]], ["Argiope", 0.99], ["Araneidae", 1]) });
  assertEquals(firstAnswer(abroad, "unknown", 80).verdict.scientificName, "Argiope protensa");
  assertEquals(firstAnswer(abroad, "us", 80).verdict.scientificName, "Argiope radon");
  const either = look(us, { world: view([["Argiope modesta", "Araneidae", 0.3]], ["Argiope", 0.97], ["Araneidae", 1]) });
  assertEquals([firstAnswer(either, "unknown", 80).sure, firstAnswer(either, "unknown", 80).verdict.scientificName], [true, "Argiope sp."]);
  assertEquals(firstAnswer(either, "unknown", 80).verdict.candidates.map((c) => c.scientificName), ["Argiope sp.", "Argiope radon"]);
});

Deno.test("a second opinion that agrees takes it further", () => {
  const same = withSecondOpinion(murky, "us", 70, read({ candidates: [cand("Neoscona crucifera", "Araneidae", 80)] }));
  assertEquals([same.level, same.scientificName, same.agreement, same.candidates[0].evidence], ["species", "Neoscona crucifera", "both", "marks"]);
  const genus = withSecondOpinion(murky, "us", 70, read({ candidates: [cand("Neoscona arabesca", "Araneidae", 80)] }));
  assertEquals([genus.level, genus.scientificName], ["genus", "Neoscona sp."]);
  const family = withSecondOpinion(murky, "us", 70, read({ candidates: [cand("Cyclosa conica", "Araneidae", 80)] }));
  assertEquals([family.level, family.scientificName], ["family", "Araneidae sp."]);
});

Deno.test("a second opinion that clashes never gets past the family", () => {
  const v = withSecondOpinion(murky, "us", 70, read({ candidates: [cand("Hogna radiata", "Lycosidae", 90)] }));
  assertEquals([v.level, v.scientificName, v.agreement], ["family", "Lycosidae sp.", "single"]);
  assertEquals(withSecondOpinion(murky, "us", 70, read({ candidates: [cand("Hogna radiata", "Lycosidae", 45)] })).scientificName, "Araneidae sp.");
});

Deno.test("no spider: turned away at once when it's plain, otherwise only after a second look", () => {
  const harvestman = firstAnswer({ ...murky, spider: 0.002 }, "us", 70);
  assertEquals([harvestman.sure, harvestman.why, harvestman.verdict.outcome], [true, "not_a_spider", "not_spider"]);
  const no = read({ isSpider: false });
  assertEquals(firstAnswer({ ...murky, spider: 0.2 }, "us", 70).why, "maybe_not_a_spider");
  assertEquals(withSecondOpinion({ ...murky, spider: 0.2 }, "us", 70, no).outcome, "not_spider");
  assertEquals(withSecondOpinion(joro, "us", 70, no).outcome, "identified");
  assertEquals(withSecondOpinion({ ...joro, spider: 0.3 }, "us", 70, read({ candidates: [cand("Trichonephila clavata", "Nephilidae", 90)] })).scientificName, "Trichonephila clavata");
});

Deno.test("nobody else available: our best guess, or an honest 'can't tell'", () => {
  assertEquals(withSecondOpinion(murky, "us", 70, null).scientificName, "Araneidae sp.");
  assertEquals(withSecondOpinion({ ...murky, spider: 0.2 }, "us", 70, null).outcome, "not_spider");
  const blur = look(view([["Hogna lenta", "Lycosidae", 0.1]], ["Hogna", 0.1], ["Lycosidae", 0.2]));
  assertEquals(withSecondOpinion(blur, "us", 70, null).outcome, "unclear");
});

Deno.test("names read well, whatever the label list says", () => {
  assertEquals(plainCase("Bold Jumping Spider"), "Bold jumping spider");
  assertEquals(plainCase("Carolina Wolf Spider"), "Carolina wolf spider");
  assertEquals(commonName("species", "Steatoda nobilis", "Theridiidae", "Cobweb weaver"), "Noble false widow");
  assertEquals(commonName("species", "Steatoda capensis", "Theridiidae", "False black widow"), "False widow");
  assertEquals(commonName("species", "Philodromus dispar", "Philodromidae", "fracksnabblöpare"), "Running crab spider");
  assertEquals(commonName("species", "Eriophora edax", "Araneidae", "Orb weavers"), "Orb weaver");
  assertEquals(commonName("species", "Callobius bennetti", "Amaurobiidae", "Bennett's laceweaver"), "Lace weaver");
  assertEquals(familyOf("Dolomedes albineus", "Pisauridae"), "Dolomedidae");
  assert(sameFamily("Nephilidae", "Araneidae") && !sameFamily("Lycosidae", "Araneidae"));
  assertEquals(familyCommon("Euctenizidae"), "Trapdoor spider");
  assert("Oecobiidae" in FAMILY_TRAITS);
});
