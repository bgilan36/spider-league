import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { runPipeline } from "./pipeline.ts";

type Row = Record<string, any>;

/** Just enough of the database client to run a week from lock to publish. */
function fakeDb(tables: Record<string, Row[]>, older: Row[] | Error = []) {
  let n = 0;
  const from = (name: string) => {
    const rows = (tables[name] ??= []);
    const tests: ((r: Row) => boolean)[] = [];
    let action: (() => Row[]) | null = null;
    const match = () => rows.filter((r) => tests.every((t) => t(r)));
    const run = () => structuredClone(action ? action() : match());
    const where = (t: (r: Row) => boolean) => { tests.push(t); return q; };
    const q: any = {
      select: () => q, order: () => q, limit: () => q,
      eq: (k: string, v: unknown) => where((r) => r[k] === v),
      neq: (k: string, v: unknown) => where((r) => r[k] !== v),
      gte: (k: string, v: any) => where((r) => r[k] >= v),
      lt: (k: string, v: any) => where((r) => r[k] < v),
      in: (k: string, v: unknown[]) => where((r) => v.includes(r[k])),
      not: () => q,
      insert: (v: Row | Row[]) => { action = () => { const added = [v].flat().map((r) => ({ id: `${name}${++n}`, ...structuredClone(r) })); rows.push(...added); return added; }; return q; },
      update: (v: Row) => { action = () => match().map((r) => Object.assign(r, structuredClone(v))); return q; },
      delete: () => { action = () => { const gone = match(); tables[name] = rows.filter((r) => !gone.includes(r)); return gone; }; return q; },
      single: () => Promise.resolve({ data: run()[0] ?? null, error: null }),
      maybeSingle: () => Promise.resolve({ data: run()[0] ?? null, error: null }),
      then: (ok: any, no: any) => Promise.resolve({ data: run(), error: null }).then(ok, no),
    };
    return q;
  };
  const rpc = (_name: string) => Promise.resolve(older instanceof Error ? { data: null, error: older } : { data: structuredClone(older), error: null });
  return { from, rpc } as any;
}

Deno.test("a week runs from lock to a published champion, with every match kept as dice fights", async () => {
  const stat = (i: number) => ({ hit_points: 50 + i * 4, damage: 40 + i * 5, speed: 60 - i * 3, defense: 45 + i, venom: 30 + i * 6, webcraft: 55 - i * 2 });
  const spiders = Array.from({ length: 5 }, (_, i) => ({
    id: `s${i}`, owner_id: `u${i}`, nickname: `Spider ${i}`, species: "Wolf spider", image_url: "x.jpg", is_approved: true,
    created_at: "2026-12-30T12:00:00.000Z", power_score: 300 + i * 11, ...stat(i),
  }));
  const tables: Record<string, Row[]> = {
    game_weeks: [{ id: "w1", starts_at: "2026-12-27T00:00:00.000Z", locks_at: "2027-01-03T00:00:00.000Z", status: "open", is_test: false }],
    spiders, profiles: spiders.map((s) => ({ id: s.owner_id, display_name: `Player ${s.owner_id}`, is_demo: false })),
  };
  const week = await runPipeline(fakeDb(tables), "w1");

  assertEquals(week.status, "published");
  assertEquals(tables.weekly_entries.length, 5);
  assertEquals(tables.brackets.length, 1);
  assert(tables.brackets[0].final_recap.length > 20);
  assertEquals(week.champion_spider_id, tables.trophies[0].spider_id);
  const played = tables.matches.filter((m) => m.spider_a_id && m.spider_b_id);
  assertEquals(played.length, 4);
  for (const m of played) {
    const a = m.rounds.filter((r: Row) => r.winner === "a").length, b = m.rounds.length - a;
    assertEquals(Math.max(a, b), 2);
    assertEquals(m.winner_id, a > b ? m.spider_a_id : m.spider_b_id);
    for (const r of m.rounds) { assert(r.log.length > 0); assertEquals(Math.min(...r.hp), 0); }
  }
});

Deno.test("an older spider stands in for a player with no new catch, at reduced strength", async () => {
  const stats = { hit_points: 60, damage: 60, speed: 60, defense: 60, venom: 60, webcraft: 60 };
  const spider = (id: string, owner: string, power_score: number, created_at: string) => ({ id, owner_id: owner, nickname: id, species: "Wolf spider", image_url: "x.jpg", is_approved: true, created_at, power_score, ...stats });
  const fresh = [spider("new1", "ana", 300, "2026-12-30T12:00:00.000Z"), spider("new2", "bo", 310, "2026-12-30T12:00:00.000Z")];
  const older = [spider("old1", "cy", 340, "2026-11-01T12:00:00.000Z"), spider("old2", "di", 280, "2026-10-01T12:00:00.000Z")];
  const setup = () => ({
    game_weeks: [{ id: "w1", starts_at: "2026-12-27T00:00:00.000Z", locks_at: "2027-01-03T00:00:00.000Z", status: "open", is_test: false }],
    spiders: [...fresh, ...older], profiles: ["ana", "bo", "cy", "di"].map((id) => ({ id, display_name: id, is_demo: false })),
  }) as Record<string, Row[]>;

  const tables = setup();
  await runPipeline(fakeDb(tables, older), "w1");
  const cup = tables.brackets[0];
  assertEquals(cup.participants.length, 4);
  const old1 = cup.participants.find((p: Row) => p.id === "old1"), new1 = cup.participants.find((p: Row) => p.id === "new1");
  assertEquals([old1.power, old1.stats.damage, old1.is_veteran], [289, 51, true]);
  assertEquals([new1.power, new1.stats.damage, new1.is_veteran], [300, 60, false]);
  assertEquals(tables.weekly_entries.find((e) => e.spider_id === "old1")?.effective_power, 289);

  // If the older spiders can't be read, the Cup still runs on the week's catches.
  const without = setup();
  const week = await runPipeline(fakeDb(without, new Error("not there yet")), "w1");
  assertEquals(week.status, "published");
  assertEquals(without.brackets[0].participants.length, 2);
});
