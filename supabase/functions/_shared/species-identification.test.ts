import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { cluesFrom, combineReadings, formatLocation, parseReading, speciesLabel, type Reading } from "./species-identification.ts";
import { chooseReaders, buildRequest, settleByCutoff } from "./vision.ts";

const cand = (scientificName: string, family: string, confidence: number, rank = "species", commonName = "x") =>
  ({ scientificName, commonName, genus: scientificName.split(" ")[0], family, rank, confidence, evidence: "marks" });
const read = (over: Record<string, unknown>): Reading => {
  const r = parseReading(JSON.stringify({ isSpider: true, observedFeatures: "seen", imageQuality: "clear", candidates: [], ...over }));
  assert(r);
  return r;
};

Deno.test("two readings that agree give the species", () => {
  const v = combineReadings([read({ candidates: [cand("Araneus diadematus", "Araneidae", 80)] }), read({ candidates: [cand("Araneus diadematus", "Araneidae", 90)] })]);
  assertEquals([v.outcome, v.level, v.scientificName, v.confidence, v.agreement], ["identified", "species", "Araneus diadematus", 85, "both"]);
});

Deno.test("agreement on the genus only gives the genus", () => {
  const v = combineReadings([read({ candidates: [cand("Pardosa amentata", "Lycosidae", 75)] }), read({ candidates: [cand("Pardosa lugubris", "Lycosidae", 72)] })]);
  assertEquals([v.level, v.scientificName], ["genus", "Pardosa sp."]);
  assertEquals(v.candidates.map((c) => c.scientificName), ["Pardosa sp.", "Pardosa amentata", "Pardosa lugubris"]);
});

Deno.test("agreement on the family only gives the family and its plain name", () => {
  const v = combineReadings([read({ candidates: [cand("Steatoda grossa", "Theridiidae", 80)] }), read({ candidates: [cand("Latrodectus mactans", "Theridiidae", 60)] })]);
  assertEquals([v.level, speciesLabel(v)], ["family", "Theridiidae sp. (Cobweb spider)"]);
});

Deno.test("different families ask for a tie-break, then settle", () => {
  const pair = [read({ candidates: [cand("Hogna radiata", "Lycosidae", 60)] }), read({ candidates: [cand("Eratigena atrica", "Agelenidae", 82)] })];
  assertEquals(combineReadings(pair).outcome, "disagree");
  assertEquals(combineReadings(pair, true).scientificName, "Eratigena atrica");
});

Deno.test("a lone unsure reading steps back to genus, then family", () => {
  assertEquals(combineReadings([read({ candidates: [cand("Araneus trifolium", "Araneidae", 62)] })]).scientificName, "Araneus sp.");
  assertEquals(combineReadings([read({ candidates: [cand("Araneus trifolium", "Araneidae", 40)] })]).scientificName, "Araneidae sp.");
  assertEquals(combineReadings([read({ imageQuality: "poor", candidates: [cand("Araneus trifolium", "Araneidae", 95)] })]).level, "genus");
});

Deno.test("not a spider needs every reading to say so", () => {
  const no = read({ isSpider: false });
  const yes = read({ candidates: [cand("Salticus scenicus", "Salticidae", 90)] });
  assertEquals(combineReadings([no, no]).outcome, "not_spider");
  assertEquals(combineReadings([no, yes]).outcome, "disagree");
});

Deno.test("bad model output is rejected or cleaned", () => {
  assertEquals(parseReading("sorry, no"), null);
  assertEquals(parseReading('{"candidates":[]}'), null);
  const r = parseReading('```json\n{"isSpider":true,"candidates":[{"scientificName":"Araneus <b>sp.","family":"araneidae","rank":"species","confidence":250},{"scientificName":"Bad","family":"nope"}]}\n```');
  assertEquals(r?.candidates.map((c) => [c.scientificName, c.rank, c.confidence]), [["Araneus sp.", "genus", 97]]);
  assertEquals(combineReadings([read({ candidates: [] })]).outcome, "unreadable");
});

Deno.test("readers: own keys first, two different models each time", () => {
  assertEquals(chooseReaders({ gemini: true, openai: true, lovable: true }).map((r) => r.provider), ["google", "openai"]);
  const g = chooseReaders({ gemini: true, openai: false, lovable: true });
  assertEquals(new Set(g.map((r) => r.model)).size, 2);
  assertEquals(chooseReaders({ gemini: false, openai: false, lovable: true }).every((r) => r.provider === "lovable"), true);
  assertEquals(chooseReaders({ gemini: false, openai: false, lovable: false }), []);
  const body = buildRequest(g[0], "data:image/jpeg;base64,AA==", "ctx") as any;
  assertEquals(body.messages[1].content[1].image_url.url, "data:image/jpeg;base64,AA==");
});

Deno.test("location is rounded and never invented", () => {
  assertEquals(formatLocation({ latitude: 40.7612, longitude: -111.8910, name: "Salt Lake City" }), "approx coords 40.8, -111.9, Salt Lake City");
  assert(formatLocation(null).startsWith("Unknown"));
});

Deno.test("a slow second model can't hold up the answer", async () => {
  const wait = (ms: number, v: string) => new Promise<string>((r) => setTimeout(() => r(v), ms));
  const t = Date.now();
  const slow = wait(600, "late");
  const [a, b] = await settleByCutoff([slow, wait(10, "quick")], 60);
  assertEquals(Date.now() - t < 400, true);
  assertEquals(a.status, "rejected");
  assertEquals(b.status === "fulfilled" && b.value, "quick");
  const both = await settleByCutoff([wait(30, "x"), wait(10, "y")], 200);
  assertEquals(both.map((r) => r.status), ["fulfilled", "fulfilled"]);
  // With no answer by the cutoff, it keeps waiting for the first one.
  const [bad, ok] = await settleByCutoff([Promise.reject(new Error("no")), wait(80, "z")], 5);
  assertEquals([bad.status, ok.status], ["rejected", "fulfilled"]);
  await slow;
});

Deno.test("a photo too dark to call isn't given a family", () => {
  const dim = read({ imageQuality: "poor", candidates: [cand("Lycosidae", "Lycosidae", 25, "family")] });
  assertEquals(combineReadings([dim], true).outcome, "unclear");
  const other = read({ imageQuality: "poor", candidates: [cand("Theraphosidae", "Theraphosidae", 35, "family")] });
  assertEquals(combineReadings([dim, other]).outcome, "disagree");
  assertEquals(combineReadings([dim, other], true).outcome, "unclear");
  assertEquals(combineReadings([read({ candidates: [cand("Lycosidae", "Lycosidae", 55, "family")] })], true).outcome, "identified");
});

Deno.test("a family always gets the same plain name", () => {
  const v = combineReadings([read({ candidates: [cand("Agelenidae", "Agelenidae", 90, "family", "Funnel Weavers")] })], true);
  assertEquals(speciesLabel(v), "Agelenidae sp. (Funnel weaver)");
});

Deno.test("clues never name the spider", () => {
  const r = read({ observedFeatures: "Striped legs; looks like a wolf spider; Pardosa pattern; round tan body; possible Agelenidae.", candidates: [cand("Pardosa amentata", "Lycosidae", 75)] });
  assertEquals(cluesFrom(r), ["Striped legs", "Round tan body"]);
  assertEquals(cluesFrom(read({ observedFeatures: "orb-weaver shape; a crab spider" })), []);
});
