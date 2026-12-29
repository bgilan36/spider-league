import assert from "node:assert/strict";
import test from "node:test";
import { splitSpecies } from "./species.js";

test("species labels are split into a common and a scientific name", () => {
  assert.deepEqual(splitSpecies("Kukulcania hibernalis (Southern House Spider)"), { common: "Southern House Spider", scientific: "Kukulcania hibernalis", level: "species" });
  assert.deepEqual(splitSpecies("Theridiidae sp. (Cobweb Spider (species unconfirmed))"), { common: "Cobweb Spider", scientific: "Theridiidae", level: "family" });
  assert.deepEqual(splitSpecies("Lycosidae family (Wolf Spider)"), { common: "Wolf Spider", scientific: "Lycosidae", level: "family" });
  assert.equal(splitSpecies("Steatoda sp. (False widow)").level, "genus");
});

test("unnamed and free-text species still read sensibly", () => {
  assert.deepEqual(splitSpecies("Unverified Spider"), { common: "Not identified yet", scientific: "", level: "unknown" });
  assert.equal(splitSpecies("hockey bag spider").common, "Hockey bag spider");
  assert.equal(splitSpecies(null).level, "unknown");
});
