import test from "node:test";
import assert from "node:assert/strict";
import { climbOn, offerUpgrades, pickFoe, playTurn, startRun, UPGRADES, withUpgrade, wonCup, CLIMB, powerOf } from "./climb.ts";
import { bestAt, lendersFor } from "./lenders.ts";
import { guardsFor, movesFor, oddsToLand, oddsToStop } from "../../../supabase/functions/_shared/spar-fight.ts";

const rngOf = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Shaped like the league: cellar spiders, hunters, false widows, orbweavers and a few widows. */
const KINDS = [["Cellar", 40, 29, 58, 40, 10, 66], ["Crab", 54, 50, 36, 69, 13, 13], ["Cobweb", 48, 31, 46, 45, 14, 67], ["Jumping", 58, 52, 90, 55, 12, 23], ["Wolf", 71, 56, 82, 59, 21, 26], ["False widow", 58, 47, 44, 49, 33, 70], ["Orb", 61, 39, 41, 63, 18, 88], ["Widow", 63, 75, 44, 51, 94, 73]];
const spider = (id, [species, hit_points, damage, speed, defense, venom, webcraft], off = 0) => { const s = { hit_points: hit_points + off, damage: damage + off, speed: speed + off, defense: defense + off, venom, webcraft }; return { id, owner_id: `owner-${id.length * 7 + Number(id.split("-")[1] ?? 0) % 60}`, nickname: id, species, image_url: "", power_score: powerOf(s), ...s }; };
const field = Array.from({ length: 300 }, (_, i) => spider(`s-${i}`, KINDS[i % 40 === 39 ? 7 : i % 7], (i % 5) - 2));
const starter = { ...spider("starter", ["House spider", 39, 48, 47, 35, 40, 41]), owner_id: "me" }, orb = { ...spider("orb", KINDS[6]), owner_id: "me" };

/** Someone who usually picks the better odds and times it well one time in four. */
function climb(me, rng, { misses = 0.25, perfect = 0.25, stray = 0.2 } = {}) {
  let run = startRun(me, field, rng);
  for (let guard = 0; guard < 5000 && !run.over; guard++) {
    if (run.offer) { run = climbOn(run, run.offer[Math.floor(rng() * 3)], field, rng); continue; }
    const f = run.fight, u = rng(), timing = u < misses ? 0 : u < 1 - perfect ? 1 : 2;
    const pick = (list, odds) => (rng() < stray ? list[Math.floor(rng() * list.length)] : [...list].sort((a, b) => odds(b) - odds(a))[0]);
    run = playTurn(run, f.phase === "attack" ? { move: pick(movesFor(f.me, f.foe), (m) => oddsToLand(m, f.me, f.foe)), timing } : { guard: pick(guardsFor(f.incoming), (g) => oddsToStop(g, f.incoming, f.me, f.foe)), timing }, rng).run;
  }
  return run;
}
/** Share of tournaments that get past each match. */
const odds = (me, n, how) => { const runs = Array.from({ length: n }, (_, i) => climb(me, rngOf(i * 7919 + 1), how).beaten.length); return [1, 2, 3].map((m) => runs.filter((b) => b >= m).length / n); };

test("the Demo Cup is a fair game: an easy first match, a real final, and a good chance of winning", () => {
  for (const [me, first, least, most] of [[orb, 0.95, 0.5, 0.8], [starter, 0.85, 0.3, 0.6]]) {
    const [one, , cup] = odds(me, 500);
    assert.ok(one >= first, `${me.nickname} wins its first match ${Math.round(one * 100)}% of the time`);
    assert.ok(cup >= least && cup <= most, `${me.nickname} wins the cup ${Math.round(cup * 100)}% of the time`);
  }
});

test("playing well wins more cups than playing badly", () => {
  const good = odds(orb, 400, { misses: 0.08, perfect: 0.45, stray: 0.05 })[2], bad = odds(orb, 400, { misses: 0.6, perfect: 0.05, stray: 0.6 })[2];
  assert.ok(good >= bad + 0.2, `${good} against ${bad}`);
});

test("it's three matches, and the third win ends it with the cup", () => {
  let won = 0;
  for (let i = 0; i < 60; i++) {
    const end = climb(orb, rngOf(i + 1));
    assert.ok(end.over && end.beaten.length <= CLIMB.MATCHES);
    assert.equal(new Set(end.beaten.map((s) => s.id)).size, end.beaten.length);
    assert.equal(wonCup(end), end.beaten.length === CLIMB.MATCHES);
    if (!wonCup(end)) continue;
    won++;
    assert.equal(end.offer, null, "nothing left to choose");
    assert.equal(end.next, null, "nobody comes after the final");
    assert.equal(end.beaten.at(-1).id, end.foe.id);
    assert.ok(end.owned.length <= CLIMB.MATCHES - 1, "one upgrade between matches, less a safety line that was used");
  }
  assert.ok(won > 0);
  assert.equal(CLIMB.SCALE.length, CLIMB.MATCHES);
  assert.equal(CLIMB.REACH.length, CLIMB.MATCHES);
});

test("every opponent is new, is never your own spider, and they get tougher", () => {
  const rng = rngOf(5), totals = [0, 0, 0];
  for (let i = 0; i < 200; i++) {
    const met = [];
    for (let m = 1; m <= CLIMB.MATCHES; m++) { const foe = pickFoe([...field, { ...orb, id: "mine-too" }], m, orb, met, rng); met.push(foe); totals[m - 1] += foe.power_score; }
    assert.equal(new Set(met.map((s) => s.id)).size, CLIMB.MATCHES);
    assert.ok(met.every((s) => s.owner_id !== "me"));
  }
  assert.ok(totals[0] < totals[1] && totals[1] < totals[2]);
  // A league with hardly anyone in it still has someone to fight.
  assert.ok(pickFoe([field[0]], 3, orb, [field[0]], rng).id);
});

test("the first move is the player's, and sitting and waiting keeps it that way", () => {
  const slow = { ...orb, speed: 1 }, rng = rngOf(3);
  const run = startRun(slow, field, rng);
  assert.equal(run.fight.phase, "attack");
  assert.ok(run.fight.foe.stats.speed > 1, "the opponent keeps its own speed");
  const won = { ...run, beaten: [field[0]], offer: ["ambush"] };
  assert.equal(climbOn(won, "ambush", field, rng).fight.phase, "attack");
  assert.equal(climbOn(won, "armor", field, rng).fight.phase, "defend");
});

test("wounds carry over, a rest gives some back, and HP never goes past full", () => {
  const rng = rngOf(11), run = startRun(orb, field, rng);
  const nearly = { ...run, fight: { ...run.fight, me: { ...run.fight.me, hp: 20 }, foe: { ...run.fight.foe, hp: 1, stats: { ...run.fight.foe.stats, speed: 1, defense: 1 } } } };
  let after = nearly;
  for (let i = 0; i < 40 && !after.offer && !after.over; i++) after = playTurn(after, after.fight.phase === "attack" ? { move: "bite", timing: 2 } : { guard: "brace", timing: 2 }, rng).run;
  assert.ok(after.offer, "won");
  assert.equal(after.hp, Math.min(orb.hit_points, after.fight.me.hp + Math.round(orb.hit_points * CLIMB.REST)));
  const next = climbOn(after, "fangs", field, rng);
  assert.equal(next.fight.me.hp, after.hp);
  assert.equal(next.stats.damage, orb.damage + CLIMB.POINTS);
  assert.equal(next.foe.id, after.next.id, "the one it said was next");
  assert.deepEqual(withUpgrade(orb, 55, "meal").hp, orb.hit_points);
});

test("the safety line catches one knockout, then it's gone", () => {
  const rng = rngOf(2), run = startRun(orb, field, rng);
  const last = { ...run, owned: ["line"], fight: { ...run.fight, phase: "defend", incoming: "bite", me: { ...run.fight.me, hp: 1 }, foe: { ...run.fight.foe, hp: 500 } } };
  let t = { run: last, saved: false };
  for (let i = 0; i < 60 && !t.saved; i++) t = playTurn(t.run, t.run.fight.phase === "attack" ? { move: "bite", timing: 0 } : { guard: "brace", timing: 0 }, rng);
  assert.ok(t.saved);
  assert.equal(t.run.fight.me.hp, CLIMB.LINE_HP);
  assert.equal(t.run.fight.phase, "attack");
  assert.ok(!t.run.over && !t.run.owned.includes("line") && !t.events.some((e) => e.type === "over"));
});

test("upgrades offered are three different ones, help a hurt spider, and skip what it already has", () => {
  const rng = rngOf(9), stats = orb;
  for (let i = 0; i < 300; i++) {
    const hurt = offerUpgrades({ owned: ["ambush", "eyes"], stats }, 10, rng), well = offerUpgrades({ owned: [], stats }, stats.hit_points, rng);
    for (const o of [hurt, well]) { assert.equal(new Set(o).size, 3); assert.ok(o.every((id) => UPGRADES[id])); }
    assert.ok(hurt.includes("meal") || hurt.includes("molt"));
    assert.ok(!hurt.includes("ambush") && !hurt.includes("eyes") && !well.includes("meal"));
  }
});

test("the three to borrow are the same all day, come from different players, and don't all play alike", () => {
  const latest = field.slice(0, 40), a = lendersFor(latest, "2027-01-03");
  assert.deepEqual(a.map((s) => s.id), lendersFor([...latest].reverse(), "2027-01-03").map((s) => s.id));
  assert.equal(new Set(a.map((s) => s.owner_id)).size, 3);
  assert.equal(new Set(a.map(bestAt)).size, 3);
  assert.ok(new Set(Array.from({ length: 10 }, (_, d) => lendersFor(latest, `2027-01-1${d}`).map((s) => s.id).join())).size > 3, "different from day to day");
  assert.equal(lendersFor(latest.slice(0, 2), "x").length, 2);
});

test("three styles to borrow, even when one player caught every spider of one kind", () => {
  const venomous = field.slice(0, 40).filter((s) => bestAt(s) === "venom").map((s) => s.id);
  assert.ok(venomous.length);
  const latest = field.slice(0, 40).map((s) => (venomous.includes(s.id) || bestAt(s) === "speed" ? { ...s, owner_id: "busy" } : s));
  for (let d = 1; d < 29; d++) assert.equal(new Set(lendersFor(latest, `2027-02-${d}`).map(bestAt)).size, 3);
});
