import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { act, bonusOf, chanceToBeat, chooseGuard, chooseMove, FIGHT, followUp, guardsFor, movesFor, oddsToLand, startFight, strengthOf, type FightState, type Timing } from "./spar-fight.ts";
import { gainsFromFight, totalGain, type SparSpider } from "./sparring.ts";

const st = (hit_points = 60, damage = 50, speed = 50, defense = 50, venom = 50, webcraft = 50) => ({ hit_points, damage, speed, defense, venom, webcraft });
const lcg = (seed: number) => () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
/** Feeds exact dice. A d20 showing n is (n - 0.5) / 20. */
const script = (...v: number[]) => { let i = 0; return () => { if (i >= v.length) throw new Error("ran out of rolls"); return v[i++]; }; };
const die = (n: number) => (n - 0.5) / 20;
const play = (a: any, b: any, rng: () => number, timing: Timing = 1) => {
  let s = startFight(a, b, rng), turns = 0;
  const log: any[] = [];
  while (s.phase !== "over") {
    const r = act(s, s.phase === "attack" ? { move: chooseMove(s.me, s.foe, rng), timing } : { guard: chooseGuard(s.me, s.foe, s.incoming!, rng), timing }, rng);
    s = r.state; log.push(...r.events);
    if (++turns > 60) throw new Error("never ended");
  }
  return { s, log, turns };
};

Deno.test("HP is the health bar, and the fight ends exactly when one reaches zero", () => {
  const rng = lcg(7);
  for (let i = 0; i < 1500; i++) {
    const { s, log } = play(st(40 + (i % 60), 30 + (i % 50)), st(90 - (i % 50), 70 - (i % 40), 60), rng);
    assertEquals(s.me.max, 40 + (i % 60));
    assert((s.me.hp === 0) !== (s.foe.hp === 0));
    assertEquals(log.filter((e) => e.type === "over").length, 1);
    assertEquals(log.at(-1), { type: "over", winner: s.foe.hp === 0 ? "me" : "foe" });
    assert(log.filter((e) => e.type === "clash").every((e) => e.attack.die >= 1 && e.attack.die <= 20 && e.defend.die >= 1 && e.defend.die <= 20));
  }
});

Deno.test("the faster spider strikes first", () => {
  assertEquals(startFight(st(60, 50, 80), st(), lcg(1)).phase, "attack");
  const s = startFight(st(60, 50, 30), st(), lcg(1));
  assertEquals(s.phase, "defend");
  assert(s.incoming);
});

Deno.test("timing, the die and the attribute all add to the roll", () => {
  // foe's guard, foe's timing (good), my die 12, foe's die 12
  const s = startFight(st(60, 86), st(), lcg(1));
  const { events } = act(s, { move: "bite", timing: 2 }, script(0.5, 0.5, die(12), die(12), 0.1));
  const c = events[0] as any;
  assertEquals([c.attack.die, c.attack.bonus, c.attack.timing, c.attack.total], [12, bonusOf(86), 4, 12 + bonusOf(86) + 4]);
  assertEquals([c.defend.timing, c.landed], [2, true]);
  assertEquals(c.hp, 60 - c.damage);
});

Deno.test("a 1 always misses, a 20 always lands hard", () => {
  const strong = st(60, 100), weak = st(99, 20, 20, 20);
  const miss = act(startFight(strong, weak, lcg(1)), { move: "bite", timing: 2 }, script(0.1, 0.1, die(1), die(2), 0.1)).events[0] as any;
  assertEquals(miss.landed, false);
  const even = { ...st(60, 10), speed: 90 };
  const crit = act(startFight(even, st(99, 50, 80, 80), lcg(1)), { move: "bite", timing: 0 }, script(0.1, 0.9, die(20), die(19), 0.1)).events[0] as any;
  assertEquals([crit.landed, crit.critical], [true, true]);
});

const defending = (incoming: any, over: Partial<FightState> = {}): FightState => ({ ...startFight(st(), st(60, 50, 40), lcg(3)), phase: "defend", incoming, ...over });

Deno.test("dodge is all or nothing, brace always softens it", () => {
  const go = (guard: any, a: number, d: number) => act(defending("bite"), { guard, timing: 0 }, script(0.1, die(a), die(d))).events[0] as any;
  assertEquals(go("dodge", 5, 15).damage, 0);
  const full = go("dodge", 15, 5).damage, braced = go("brace", 15, 5).damage, held = go("brace", 5, 15).damage;
  assert(full > braced && braced > held && held > 0);
});

Deno.test("venom keeps hurting until the end, and webs spoil the next rolls", () => {
  let r = act(defending("venom"), { guard: "dodge", timing: 0 }, script(0.1, die(15), die(5)));
  const tick = strengthOf("venom", st()).tick;
  assert((r.events[0] as any).poisoned);
  // Poison bites at the start of my turn, straight away.
  assertEquals(r.events[1], { type: "poison", on: "me", damage: tick, hp: r.state.me.hp });
  assertEquals(r.state.me.poison, { tick });
  r = act(defending("web"), { guard: "dodge", timing: 0 }, script(0.1, die(15), die(5)));
  assert(r.state.me.tangled);
  const c = act(r.state, { move: "bite", timing: 0 }, script(0.1, 0.1, die(10), die(10), 0.1)).events[0] as any;
  assertEquals(c.attack.tangled, -FIGHT.WEB.tangle);
});

Deno.test("one dose of venom is all a spider can take, then a web builder wraps and a hunter pounces", () => {
  const weaver = st(60, 50, 40, 50, 50, 80), hunter = st(60, 50, 90, 50, 50, 25);
  let s = startFight({ ...weaver, speed: 60 }, st(90, 50, 40), lcg(1));
  assertEquals(movesFor(s.me, s.foe), ["bite", "venom", "web"]);
  // A miss leaves the venom in the fangs.
  s = act(s, { move: "venom", timing: 0 }, script(0.5, 0.5, die(1), die(12), 0.1)).state;
  assertEquals(movesFor(s.me, s.foe)[1], "venom");
  const dosed = { ...startFight({ ...weaver, speed: 60 }, st(90, 50, 40), lcg(1)) };
  dosed.foe = { ...dosed.foe, poison: { tick: 6 } };
  assertEquals(movesFor(dosed.me, dosed.foe), ["bite", "wrap", "web"]);
  assertEquals([followUp(weaver), followUp(hunter)], ["wrap", "pounce"]);
  // Asking for a second dose anyway, as an older page might, gets the follow-up.
  assertEquals((act(dosed, { move: "venom", timing: 1 }, lcg(5)).events[0] as any).move, "wrap");
  let refused = false;
  try { act(dosed, { move: "pounce", timing: 1 }, lcg(5)); } catch { refused = true; }
  assert(refused);
});

Deno.test("a wrap hits a tangled spider harder, and a pounce can only be braced", () => {
  assert(strengthOf("wrap", st(), true).hit > strengthOf("bite", st()).hit && strengthOf("wrap", st()).hit < strengthOf("bite", st()).hit);
  assertEquals([guardsFor("pounce"), guardsFor("bite")], [["brace"], ["dodge", "brace"]]);
  const c = act(defending("pounce"), { guard: "dodge", timing: 0 }, script(0.1, die(5), die(15))).events[0] as any;
  assertEquals([c.guard, c.landed], ["brace", false]);
  assert(c.damage > 0);
});

Deno.test("each attribute is worth about the same, and venom isn't the odd one out", () => {
  const edge = (k: string) => { const rng = lcg(41); let w = 0; for (let i = 0; i < 2500; i++) if (play({ ...st(), [k]: 80 }, st(), rng).s.foe.hp === 0) w++; return w / 2500; };
  const all = Object.fromEntries(["damage", "speed", "defense", "venom", "webcraft"].map((k) => [k, edge(k)]));
  for (const [k, v] of Object.entries(all)) assert(v > 0.54 && v < 0.78, `${k} ${v}`);
});

Deno.test("odds shown to the player match the dice", () => {
  assertEquals(chanceToBeat(0), (190 - 0) / 400); // ties go to the defender, a natural 20 beats all but a 20, a natural 1 never lands
  assert(chanceToBeat(4) > 0.6 && chanceToBeat(-4) < 0.35);
  const f = startFight(st(60, 90), st(), lcg(1));
  assert(oddsToLand("bite", f.me, f.foe) > oddsToLand("venom", f.me, f.foe));
  assert(oddsToLand("bite", f.me, { ...f.foe, tangled: true }) > oddsToLand("bite", f.me, f.foe));
});

Deno.test("even spiders split the wins, and better timing wins more", () => {
  const rate = (t: Timing) => { const rng = lcg(11 + t); let w = 0; for (let i = 0; i < 3000; i++) if (play(st(), st(), rng, t).s.foe.hp === 0) w++; return w / 3000; };
  const [none, good, perfect] = [rate(0), rate(1), rate(2)];
  assert(none > 0.25 && none < good && good > 0.45 && good < 0.64 && perfect > good + 0.1 && perfect < 0.85, `${none} ${good} ${perfect}`);
});

Deno.test("a win raises the attributes that did the work, within the caps", () => {
  const me = { id: "m", owner_id: "o", nickname: "m", species: "x", image_url: "x", power_score: 310, ...st() } as SparSpider;
  const f = { ...startFight(st(), st(), lcg(1)), used: { webcraft: 30, damage: 44, speed: 9 } } as FightState;
  assertEquals(gainsFromFight(me, f, false, 6), { damage: 1, webcraft: 1 });
  assertEquals(gainsFromFight(me, f, true, 6), { damage: 2, webcraft: 1 });
  assertEquals(gainsFromFight(me, { ...f, me: { ...f.me, hp: 5 } }, false, 6), { damage: 1, hit_points: 1 });
  assertEquals(totalGain(gainsFromFight(me, f, true, 1)), 1);
  assertEquals(gainsFromFight(me, f, true, 0), {});
  assertEquals(gainsFromFight({ ...me, damage: 100 }, f, false, 6), { webcraft: 1, speed: 1 });
});
