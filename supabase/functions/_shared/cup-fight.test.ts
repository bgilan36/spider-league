import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { boutEvents, playBout, playMatch, tally, whyItWon } from "./cup-fight.ts";
import { makeRng, recapOfFinal, simulateBracket } from "./tournament-engine.ts";

const st = (hit_points = 60, damage = 50, speed = 50, defense = 50, venom = 50, webcraft = 50) => ({ hit_points, damage, speed, defense, venom, webcraft });
const power = (s: any) => Object.values(s).reduce((a: any, b: any) => a + b, 0) as number;

Deno.test("the saved log replays to the same result", () => {
  const rng = makeRng("log");
  for (let i = 0; i < 400; i++) {
    const b = playBout(st(40 + (i % 50), 30 + (i % 40)), st(70, 60, 40 + (i % 30)), rng);
    const hp = [...b.max], ev = boutEvents(b);
    for (const e of ev) { const hit = e.type === "poison" ? (e.on === "me" ? 0 : 1) : e.by === "me" ? 1 : 0; hp[hit] -= e.damage; assertEquals(hp[hit], e.hp); if (e.type === "clash") assertEquals(e.attack.total, e.attack.die + e.attack.bonus + e.attack.timing + e.attack.tangled); }
    assertEquals(hp, b.hp);
    const [ta, tb] = tally([b]);
    assertEquals([ta.total, tb.total], [b.max[1] - b.hp[1], b.max[0] - b.hp[0]]);
  }
});

Deno.test("best of three, neither side of the bracket has an edge, and the stronger spider usually wins", () => {
  const rng = makeRng("fair");
  let a = 0, strong = 0;
  for (let i = 0; i < 3000; i++) {
    const m = playMatch(st(), st(), rng);
    assertEquals(Math.max(...m.score), 2); assertEquals(m.bouts.length, m.score[0] + m.score[1]);
    if (m.score[0] === 2) a++;
    if (playMatch(st(66, 55, 55, 55, 55, 55), st(), rng).score[0] === 2) strong++;
  }
  assert(a > 1380 && a < 1620, String(a));
  assert(strong > 1900 && strong < 2700, String(strong));
});

Deno.test("reasons name the right winner and never claim what didn't happen", () => {
  const rng = makeRng("why");
  for (let i = 0; i < 1500; i++) {
    const A = st(40 + (i * 7) % 55, 20 + (i * 11) % 75, 25 + (i * 5) % 70, 30 + (i * 3) % 55, 10 + (i * 13) % 88, 10 + (i * 17) % 90), B = st(60, 45, 48, 56, 17, 70);
    const m = playMatch(A, B, rng), won = m.score[0] === 2;
    const why = whyItWon({ name: "Ann", power: power(A), stats: A }, { name: "Bo", power: power(B), stats: B }, m.bouts);
    assert(why.length >= 1 && why.length <= 3);
    assert(why[0].startsWith(won ? "Ann's" : "Bo's"), why[0]);
    const all = why.join(" "), [ta, tb] = tally(m.bouts), [w, l] = won ? [ta, tb] : [tb, ta];
    if (all.includes("dice were on its side")) assert(w.dice / w.rolls > l.dice / l.rolls);
    if (all.includes("worse dice")) assert(w.dice / w.rolls < l.dice / l.rolls);
    if (all.includes("was the favorite")) assert((won ? power(B) - power(A) : power(A) - power(B)) > 0);
    assert(!/undefined|NaN/.test(all), all);
  }
});

Deno.test("a final can be told without an AI model", () => {
  const ps = [1, 2, 3].map((n) => ({ id: `p${n}`, spider_id: `p${n}`, owner_id: `o${n}`, owner_name: "x", name: `Spider${n}`, species: "s", image_url: null, power: 330 - n * 10, stats: st(60 - n), is_wild: false, is_veteran: false }));
  const r = simulateBracket(ps as any, 4, "k", false);
  assert(recapOfFinal(r)!.includes(r.champion.name));
});
