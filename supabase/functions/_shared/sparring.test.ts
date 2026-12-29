import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { difficultyOf, earnsPoints, gainsFor, pickOpponents, roomToGrow, spar, sparringClock, totalGain, type SparSpider } from "./sparring.ts";
import { SPARRING } from "./tournament-config.ts";

const mk = (id: string, power: number, over: Partial<SparSpider> = {}): SparSpider => {
  const v = Math.round(power / 6);
  return { id, owner_id: `o-${id}`, nickname: id, species: `Genus${id} species${id}`, image_url: "x", power_score: v * 6, hit_points: v, damage: v, speed: v, defense: v, venom: v, webcraft: v, ...over };
};
const pool = Array.from({ length: 60 }, (_, i) => mk(`s${i}`, 220 + i * 4));

Deno.test("offers three matched opponents, never your own, and holds them steady", () => {
  const me = mk("me", 300);
  const own = mk("mine2", 300, { owner_id: "o-me" });
  const a = pickOpponents(me, [...pool, own, me], "u:2026-12-28:0");
  assertEquals(a.length, 3);
  assertEquals(a, pickOpponents(me, [...pool, own, me], "u:2026-12-28:0"));
  assert(a.every((o) => o.spider.owner_id !== "o-me"));
  assertEquals(a.map((o) => o.difficulty), ["easier", "even", "tougher"]);
  assert(JSON.stringify(a) !== JSON.stringify(pickOpponents(me, pool, "u:2026-12-28:1")));
});

Deno.test("prefers a different kind of spider", () => {
  const me = mk("me", 300, { species: "Argiope aurantia (Garden)" });
  const same = Array.from({ length: 20 }, (_, i) => mk(`a${i}`, 300, { species: "Argiope aurantia (Garden)" }));
  assert(pickOpponents(me, [...same, ...pool], "k").every((o) => !o.spider.species.startsWith("Argiope")));
});

Deno.test("only wins earn points, only in attributes that won rounds, within the caps", () => {
  let wins = 0;
  for (let i = 0; i < 400; i++) {
    const me = mk("me", 300), them = mk("them", i % 2 ? 330 : 300);
    const r = spar(me, them, `seed${i}`, 6);
    if (!r.won) { assertEquals(r.gains, {}); continue; }
    wins++;
    const wonOn = r.rounds.filter((x) => x.winner === "a").map((x) => x.attribute);
    assert(Object.keys(r.gains).every((k) => wonOn.includes(k as any)));
    assertEquals(totalGain(r.gains), i % 2 ? 3 : 2);
    assertEquals(totalGain(spar(me, them, `seed${i}`, 1).gains), 1);
    assertEquals(totalGain(spar(me, them, `seed${i}`, 0).gains), 0);
  }
  assert(wins > 120 && wins < 280);
});

Deno.test("attributes stop at 100", () => {
  const me = mk("me", 600);
  assertEquals(gainsFor(me, mk("t", 600), [{ attribute: "speed", a_value: 1, b_value: 1, a_strength: 1, b_strength: 1, winner: "a" }], 6), {});
});

Deno.test("caps and clock", () => {
  assertEquals(roomToGrow(0, 0), SPARRING.MAX_GAIN_PER_WEEK);
  assertEquals(roomToGrow(5, 5), 1);
  assertEquals(roomToGrow(0, 17), 1);
  assertEquals(roomToGrow(9, 9), 0);
  assertEquals(difficultyOf(300, 330), "tougher");
  assertEquals([earnsPoints(300, 240), earnsPoints(300, 239), earnsPoints(300, 500)], [true, false, true]);
  const c = sparringClock(new Date("2026-12-29T06:30:00Z")); // 10:30pm Monday, Pacific
  assertEquals([c.day, c.resetsAt.toISOString(), c.weekFrom.toISOString()], ["2026-12-28", "2026-12-29T08:00:00.000Z", "2026-12-28T01:00:00.000Z"]);
});
