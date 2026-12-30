import test from "node:test";
import assert from "node:assert/strict";
import { showIdentified, withIdentified } from "./identified.ts";

const mystery = { id: "p1", spider_id: "s1", name: "ShadowFang Unverified", species: "Unverified Spider", power: 278 };
const known = { id: "p2", spider_id: "s2", name: "Old Name", species: "Dolomedes tenebrosus (Dark Fishing Spider)", power: 300 };
const wild = { id: "p3", spider_id: null, name: "Wild One", species: "Unverified Spider", power: 200 };
const brackets = [{ id: "b", champion_participant_id: "p1", participants: [mystery, known, wild] }];
const matches = [
  { id: "m1", spider_a_id: "p1", spider_b_id: "p2", commentary: "ShadowFang Unverified beat Old Name. ShadowFang Unverified won." },
  { id: "m2", spider_a_id: "p2", spider_b_id: "p3", commentary: "Old Name beat Wild One." },
];
const now = [{ id: "s1", nickname: "ShadowFang", species: "Dysdera crocata (Woodlouse Hunter)" }, { id: "s2", nickname: "New Name", species: "Something else" }];
const db = (result) => { const asked = []; return { asked, from: () => ({ select: () => ({ in: async (_c, ids) => { asked.push(ids); return result; } }) }) }; };

test("a spider identified after its Cup shows what it turned out to be", () => {
  const out = showIdentified(brackets, matches, now);
  assert.deepEqual(out.brackets[0].participants[0], { ...mystery, name: "ShadowFang", species: "Dysdera crocata (Woodlouse Hunter)" });
  assert.equal(out.matches[0].commentary, "ShadowFang beat Old Name. ShadowFang won.");
});

test("everyone else stays as they entered, and the saved Cup isn't touched", () => {
  const out = showIdentified(brackets, matches, now);
  assert.equal(out.brackets[0].participants[1], known);
  assert.equal(out.brackets[0].participants[2], wild);
  assert.equal(out.matches[1], matches[1]);
  assert.equal(brackets[0].participants[0].name, "ShadowFang Unverified");
});

test("still unidentified means nothing changes", () => {
  const out = showIdentified(brackets, matches, [{ id: "s1", nickname: "ShadowFang Unverified", species: "Unverified Spider" }]);
  assert.equal(out.brackets[0].participants[0], mystery);
});

test("only unidentified entrants are looked up, and a failed lookup shows the Cup as entered", async () => {
  const ok = db({ data: now, error: null });
  assert.equal((await withIdentified(ok, brackets, matches)).brackets[0].participants[0].name, "ShadowFang");
  assert.deepEqual(ok.asked, [["s1"]]);
  const none = db({ data: [], error: null });
  await withIdentified(none, [{ participants: [known] }]);
  assert.deepEqual(none.asked, []);
  const log = console.error; console.error = () => {};
  try { assert.equal((await withIdentified(db({ data: null, error: new Error("x") }), brackets, matches)).brackets, brackets); } finally { console.error = log; }
});
