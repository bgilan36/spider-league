import test from "node:test";
import assert from "node:assert/strict";
import { biteOf, buildGuide, COMMON_TOTAL } from "./guide.ts";

const sp = (slug, common_name, scientific_name) => ({ slug, common_name, scientific_name, family: "", danger: "minimal" });
const library = [
  sp("wolf_spider", "Wolf Spider", "Lycosidae sp."), sp("garden_orb_weaver", "Garden Orb Weaver", "Araneus diadematus"), sp("cat_faced_spider", "Cat-faced Spider", "Araneus gemmoides"),
  sp("woodlouse_hunter", "Woodlouse Hunter", "Dysdera crocata"), sp("barn_spider", "Barn Spider", "Araneus cavaticus"),
];
let n = 0;
const got = (species, power_score = 300, created_at = `2026-12-${10 + n}`) => ({ id: `s${n++}`, nickname: "x", species, image_url: "", power_score, created_at });

test("each catch is filed under its species, however the label was written", () => {
  const g = buildGuide(library, [got("Araneus diadematus (Cross Orbweaver)"), got("Lycosidae family (Wolf Spider)"), got("Wolf spider", 400), got("Araneus gemmoides (Cat-faced Spider)"), got("Barn Spider")]);
  const count = Object.fromEntries(g.entries.map((e) => [e.slug, e.catches.length]));
  assert.deepEqual(count, { wolf_spider: 2, garden_orb_weaver: 1, cat_faced_spider: 1, barn_spider: 1, woodlouse_hunter: 0 });
  assert.equal(g.entries.find((e) => e.slug === "wolf_spider").catches[0].power_score, 400, "strongest first");
  assert.equal(g.found, 4);
  assert.equal(g.commonFound, 3, "the cat-faced spider isn't on the common list");
});

test("finds that aren't in the guide are kept, and the same kind is grouped once", () => {
  const g = buildGuide(library, [got("Agelenidae sp. (Funnel Weaver)"), got("Agelenidae sp. (Funnel Weavers)"), got("Unverified Spider")]);
  assert.equal(g.found, 0);
  assert.deepEqual(g.others.map((e) => e.catches.length).sort(), [1, 2]);
});

test("found species lead, newest first, then the common ones, then the rest", () => {
  const g = buildGuide(library, [got("Dysdera crocata (Woodlouse Hunter)", 300, "2026-12-01"), got("Araneus gemmoides (Cat-faced Spider)", 300, "2026-12-20")]);
  assert.deepEqual(g.entries.map((e) => e.slug), ["cat_faced_spider", "woodlouse_hunter", "barn_spider", "garden_orb_weaver", "wolf_spider"]);
});

test("bites are described in three plain levels", () => {
  assert.deepEqual(["minimal", "low", "moderate", "high", "extreme"].map(biteOf), ["harmless", "mild", "mild", "dangerous", "dangerous"]);
  assert.equal(COMMON_TOTAL, 39);
});
