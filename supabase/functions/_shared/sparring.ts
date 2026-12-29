/** Opponents, limits and rewards for weekday sparring. The fight itself is in spar-fight.ts. Tested in sparring.test.ts. */
import { SPARRING, STAT_KEYS, type StatKey } from "./tournament-config.ts";
import type { FightState } from "./spar-fight.ts";
import { buildNormalizer, commentaryFor, makeRng, openWeekFor, simulateMatch, zonedToUtc, localParts, type Participant, type RoundResult, type Stats } from "./tournament-engine.ts";

export interface SparSpider {
  id: string; owner_id: string; nickname: string; species: string; image_url: string;
  power_score: number; hit_points: number; damage: number; speed: number; defense: number; venom: number; webcraft: number;
}
export type Gains = Partial<Record<StatKey, number>>;
export type Difficulty = "easier" | "even" | "tougher";

export const statsOf = (s: SparSpider): Stats => Object.fromEntries(STAT_KEYS.map((k) => [k, s[k] ?? 0])) as Stats;
export const totalGain = (g: Gains | null | undefined) => STAT_KEYS.reduce((n, k) => n + (Number(g?.[k]) || 0), 0);

export function asParticipant(s: SparSpider, ownerName: string | null = null): Participant {
  return {
    id: s.id, spider_id: s.id, owner_id: s.owner_id, owner_name: ownerName, name: s.nickname, species: s.species,
    image_url: s.image_url, power: s.power_score, stats: statsOf(s), is_wild: false, is_veteran: false,
  };
}

/** Pacific calendar day, its end, and the start of the Cup week that sparring counts toward. */
export function sparringClock(now: Date) {
  const p = localParts(now);
  const day = `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
  const next = new Date(Date.UTC(p.y, p.m - 1, p.d + 1));
  const resetsAt = zonedToUtc(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), 0);
  const week = openWeekFor(now);
  // The previous Cup locked seven days before this one does. Sparring since then counts toward this Cup.
  return { day, resetsAt, weekId: week.id, weekFrom: new Date(week.locksAt.getTime() - 7 * 86400000) };
}

export function difficultyOf(mine: number, theirs: number): Difficulty {
  const r = theirs / Math.max(1, mine);
  return r >= SPARRING.TOUGH_RATIO ? "tougher" : r <= 0.94 ? "easier" : "even";
}

const kind = (species: string) => species.trim().toLowerCase().split(/[\s(]+/).slice(0, 2).join(" ");

/**
 * Three opponents: one a little weaker, one level, one stronger.
 * The same seed gives the same three, so refreshing can't fish for an easy win.
 */
export function pickOpponents(mine: SparSpider, pool: SparSpider[], seed: string): { spider: SparSpider; difficulty: Difficulty }[] {
  const rng = makeRng(`spar:${seed}`);
  const eligible = pool.filter((s) => s.id !== mine.id && s.owner_id !== mine.owner_id && s.power_score > 0);
  const different = eligible.filter((s) => kind(s.species) !== kind(mine.species));
  const from = different.length >= 6 ? different : eligible;
  const targets = [0.9 + rng() * 0.04, 0.98 + rng() * 0.05, 1.1 + rng() * 0.1];
  const picked: SparSpider[] = [];
  const owners = new Set<string>();
  for (const t of targets) {
    const want = mine.power_score * t;
    const near = from
      .filter((s) => !picked.includes(s))
      .map((s) => ({ s, d: Math.abs(s.power_score - want) + (owners.has(s.owner_id) ? 25 : 0) }))
      .sort((a, b) => a.d - b.d || a.s.id.localeCompare(b.s.id))
      .slice(0, 5);
    if (!near.length) continue;
    const { s } = near[Math.floor(rng() * near.length)];
    picked.push(s);
    owners.add(s.owner_id);
  }
  return picked
    .sort((a, b) => a.power_score - b.power_score)
    .map((spider) => ({ spider, difficulty: difficultyOf(mine.power_score, spider.power_score) }));
}

/** Points a win earns: the attributes that won rounds, trimmed to what the caps leave. */
export function gainsFor(mine: SparSpider, theirs: SparSpider, rounds: RoundResult[], room: number): Gains {
  const won = rounds.filter((r) => r.winner === "a").map((r) => r.attribute);
  const gains: Gains = {};
  let left = Math.max(0, room);
  const add = (k: StatKey, n: number) => {
    const give = Math.min(n, left, 100 - ((mine[k] ?? 0) + (gains[k] ?? 0)));
    if (give > 0) { gains[k] = (gains[k] ?? 0) + give; left -= give; }
  };
  for (const k of won) add(k, SPARRING.GAIN_PER_ROUND_WON);
  if (won.length && difficultyOf(mine.power_score, theirs.power_score) === "tougher") add(won[won.length - 1], SPARRING.TOUGH_BONUS);
  return gains;
}

/** Points a win earns: the two attributes that did the most work, and HP for a spider that hung on by a thread. */
export function gainsFromFight(mine: SparSpider, fight: FightState, tougher: boolean, room: number): Gains {
  const ranked = STAT_KEYS.filter((k) => (fight.used[k] ?? 0) > 0).sort((a, b) => fight.used[b]! - fight.used[a]!);
  if (fight.me.hp > 0 && fight.me.hp <= fight.me.max * 0.2) ranked.splice(1, 0, "hit_points");
  const gains: Gains = {};
  let left = Math.max(0, room);
  const add = (k: StatKey) => { if (left > 0 && (mine[k] ?? 0) + (gains[k] ?? 0) < 100) { gains[k] = (gains[k] ?? 0) + 1; left--; return true; } return false; };
  let given = 0;
  for (const k of ranked) { if (given === SPARRING.GAINS_PER_WIN) break; if (add(k)) given++; }
  if (tougher) for (const k of ranked) if (add(k)) break;
  return gains;
}

export function roomToGrow(week: number, ever: number): number {
  return Math.max(0, Math.min(SPARRING.MAX_GAIN_PER_WEEK - week, SPARRING.MAX_GAIN_EVER - ever));
}

export function spar(mine: SparSpider, theirs: SparSpider, seed: string, room: number) {
  const a = asParticipant(mine), b = asParticipant(theirs);
  const sim = simulateMatch(a, b, buildNormalizer([a, b]), seed);
  const won = sim.winner === a;
  const upset = sim.winner.power < (won ? b : a).power;
  return {
    won, rounds: sim.rounds, score: sim.score,
    commentary: commentaryFor(sim.winner, won ? b : a, sim.rounds, sim.score, upset, seed),
    gains: won ? gainsFor(mine, theirs, sim.rounds, room) : {} as Gains,
  };
}
