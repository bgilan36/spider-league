import assert from "node:assert/strict";
import test from "node:test";
import { familyGroup } from "../../supabase/functions/_shared/family-names.ts";
import { kindName, splitSpecies } from "./species.js";

test("species labels are split into a common and a scientific name", () => {
  assert.deepEqual(splitSpecies("Kukulcania hibernalis (Southern House Spider)"), { common: "Southern House Spider", scientific: "Kukulcania hibernalis", level: "species" });
  assert.deepEqual(splitSpecies("Theridiidae sp. (Cobweb Spider (species unconfirmed))"), { common: "Cobweb Spider", scientific: "Theridiidae", level: "family" });
  assert.deepEqual(splitSpecies("Lycosidae family (Wolf Spider)"), { common: "Wolf Spider", scientific: "Lycosidae", level: "family" });
  assert.equal(splitSpecies("Steatoda sp. (False widow)").level, "genus");
});

test("unnamed and free-text species still read sensibly", () => {
  assert.deepEqual(splitSpecies("Unverified Spider"), { common: "Not identified yet", scientific: "", level: "unknown" });
  assert.equal(splitSpecies("hockey bag spider").common, "Hockey Bag Spider");
  assert.equal(splitSpecies(null).level, "unknown");
});

test("one kind of spider is always written one way", () => {
  for (const same of [["Orbweavers", "Orb Weaver", "orb weaver", "Orb-weaver Spider", "Orbweaver"], ["Wolf spider", "Wolf Spiders", "wolf spider", "Wolf Spider"], ["Widow Spiders", "Widow spider", "Widow Spider"]]) {
    for (const s of same) assert.equal(kindName(s), same.at(-1), s);
  }
  assert.equal(kindName("Garden Orb Weaver"), "Garden Orbweaver");
  assert.equal(kindName("Long-jawed orb weaver"), "Long-jawed Orbweaver");
  assert.equal(kindName("black and yellow garden spider"), "Black and Yellow Garden Spider");
  assert.equal(kindName("Jorō Spider"), "Jorō Spider");
  assert.equal(splitSpecies("Dysdera crocata (Woodlouse hunter)").common, "Woodlouse Hunter");
});

test("families read as groups people know", () => {
  assert.equal(familyGroup("Salticidae"), "Jumping spiders");
  assert.equal(familyGroup("Araneidae"), "Orbweavers");
  assert.equal(familyGroup("Tetragnathidae"), "Long-jawed orbweavers");
  assert.equal(familyGroup("Theraphosidae"), "Tarantulas");
  assert.equal(familyGroup("Nosuchidae"), "Nosuchidae");
});
