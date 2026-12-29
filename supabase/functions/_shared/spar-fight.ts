/**
 * The sparring fight: turns, twenty-sided dice, and hit points down to zero.
 * Pure rules, shared by the server (which rolls the dice) and the match screen (which shows the odds).
 *
 *   HP        how much it can take. The attribute is the health bar.
 *   Speed     who strikes first, and how well it dodges.
 *   Defense   how well it braces.
 *   Damage    Bite: the biggest single hit.
 *   Venom     Venom: a small hit, then poison at the start of each of its turns.
 *   Webcraft  Web: a small hit that tangles. A tangled spider rolls worse until its next turn is over.
 */
import type { StatKey } from "./tournament-config.ts";
import type { Stats } from "./tournament-engine.ts";

export type Move = "bite" | "venom" | "web";
export type Guard = "dodge" | "brace";
/** 0 missed the mark, 1 good, 2 perfect. */
export type Timing = 0 | 1 | 2;
export type Side = "me" | "foe";
export type Rng = () => number;

export const MOVES: Move[] = ["bite", "venom", "web"];
export const GUARDS: Guard[] = ["dodge", "brace"];
export const MOVE_STAT: Record<Move, StatKey> = { bite: "damage", venom: "venom", web: "webcraft" };
export const GUARD_STAT: Record<Guard, StatKey> = { dodge: "speed", brace: "defense" };

export const FIGHT = {
  /** Attribute points per +1 on the die, either side of 50. */
  POINTS_PER_BONUS: 9,
  TIMING_BONUS: [0, 2, 4],
  /** How often a computer-run opponent times it badly, well, perfectly. */
  FOE_TIMING: [0.3, 0.5, 0.2],
  BITE: { base: 14, perPoint: 0.20 },
  VENOM: { base: 9, perPoint: 0.10, tickBase: 3, tickPerPoint: 0.11, turns: 3 },
  WEB: { base: 10, perPoint: 0.15, tangle: 5 },
  /** Extra damage for each point the attack won by. */
  PER_MARGIN: 0.8,
  BRACE: { held: 0.15, broken: 0.55 },
  CRITICAL: 1.5,
  /** From this round on, every hit lands harder, so no match drags. */
  TIRED_FROM: 5,
  TIRED_STEP: 0.25,
} as const;

export interface Fighter { stats: Stats; hp: number; max: number; poison: { left: number; tick: number } | null; tangled: boolean }
export interface FightState { me: Fighter; foe: Fighter; round: number; phase: "attack" | "defend" | "over"; incoming: Move | null; used: Partial<Record<StatKey, number>>; first: Side }
export interface Roll { die: number; bonus: number; timing: number; tangled: number; total: number }
export type FightEvent =
  | { type: "clash"; by: Side; move: Move; guard: Guard; attack: Roll; defend: Roll; landed: boolean; critical: boolean; damage: number; poisoned: boolean; tangled: boolean; hp: number }
  | { type: "poison"; on: Side; damage: number; hp: number }
  | { type: "over"; winner: Side };

export const bonusOf = (stat: number) => Math.round((stat - 50) / FIGHT.POINTS_PER_BONUS);
const d20 = (rng: Rng) => 1 + Math.floor(rng() * 20);
const other = (s: Side): Side => (s === "me" ? "foe" : "me");

const fighter = (stats: Stats): Fighter => { const hp = Math.max(1, Math.round(stats.hit_points)); return { stats, hp, max: hp, poison: null, tangled: false }; };

/** What a move does to someone who doesn't stop it, before the margin is added. */
export function strengthOf(move: Move, stats: Stats) {
  const s = stats[MOVE_STAT[move]];
  if (move === "bite") return { hit: FIGHT.BITE.base + s * FIGHT.BITE.perPoint, tick: 0 };
  if (move === "venom") return { hit: FIGHT.VENOM.base + s * FIGHT.VENOM.perPoint, tick: Math.round(FIGHT.VENOM.tickBase + s * FIGHT.VENOM.tickPerPoint) };
  return { hit: FIGHT.WEB.base + s * FIGHT.WEB.perPoint, tick: 0 };
}

/** Chance that one roll beats another when they start this far apart. Ties go to the defender. */
export function chanceToBeat(lead: number): number {
  let n = 0;
  for (let a = 1; a <= 20; a++) for (let d = 1; d <= 20; d++) if (a === 20 && d !== 20 ? true : a === 1 ? false : a + lead > d) n++;
  return n / 400;
}
const LANDS = new Map<number, number>();
const lands = (lead: number) => { const k = Math.max(-25, Math.min(25, lead)); let v = LANDS.get(k); if (v === undefined) { v = chanceToBeat(k); LANDS.set(k, v); } return v; };

export function oddsToLand(move: Move, from: Fighter, to: Fighter, timing: Timing = 1): number {
  const guard = Math.max(...GUARDS.map((g) => bonusOf(to.stats[GUARD_STAT[g]])));
  return lands(bonusOf(from.stats[MOVE_STAT[move]]) + FIGHT.TIMING_BONUS[timing] - (from.tangled ? FIGHT.WEB.tangle : 0) - guard - 2 + (to.tangled ? FIGHT.WEB.tangle : 0));
}
export function oddsToStop(guard: Guard, move: Move, me: Fighter, from: Fighter, timing: Timing = 1): number {
  return 1 - lands(bonusOf(from.stats[MOVE_STAT[move]]) + 2 - (from.tangled ? FIGHT.WEB.tangle : 0) - bonusOf(me.stats[GUARD_STAT[guard]]) - FIGHT.TIMING_BONUS[timing] + (me.tangled ? FIGHT.WEB.tangle : 0));
}

/** Roughly how many hit points a move is worth right now. */
function worth(move: Move, from: Fighter, to: Fighter): number {
  const s = strengthOf(move, from.stats), p = oddsToLand(move, from, to);
  const poison = move === "venom" ? s.tick * (FIGHT.VENOM.turns - (to.poison?.left ?? 0)) : 0;
  const control = move === "web" && !to.tangled ? 11 : 0;
  return p * (s.hit + 2 + Math.min(poison, Math.max(0, to.hp - s.hit)) + control) + (1 - p) * s.hit * 0.2;
}
/** Picks a move the way a decent player would: usually the best one, not always. */
export function chooseMove(from: Fighter, to: Fighter, rng: Rng, sharp = 0.35): Move {
  const w = MOVES.map((m) => Math.exp(worth(m, from, to) * sharp));
  let x = rng() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < MOVES.length; i++) { x -= w[i]; if (x <= 0) return MOVES[i]; }
  return "bite";
}
export function chooseGuard(me: Fighter, from: Fighter, move: Move, rng: Rng, sharp = 6): Guard {
  const v = GUARDS.map((g) => { const p = oddsToStop(g, move, me, from); return g === "dodge" ? p : p * (1 - FIGHT.BRACE.held) + (1 - p) * (1 - FIGHT.BRACE.broken); });
  const e = v.map((x) => Math.exp(x * sharp));
  return rng() * (e[0] + e[1]) < e[0] ? "dodge" : "brace";
}
export function foeTiming(rng: Rng): Timing { const x = rng(); return x < FIGHT.FOE_TIMING[0] ? 0 : x < FIGHT.FOE_TIMING[0] + FIGHT.FOE_TIMING[1] ? 1 : 2; }

const roll = (rng: Rng, f: Fighter, stat: StatKey, timing: Timing): Roll => {
  const die = d20(rng), bonus = bonusOf(f.stats[stat]), t = FIGHT.TIMING_BONUS[timing], tangled = f.tangled ? -FIGHT.WEB.tangle : 0;
  return { die, bonus, timing: t, tangled, total: die + bonus + t + tangled };
};

function strike(s: FightState, by: Side, move: Move, guard: Guard, atkTiming: Timing, defTiming: Timing, rng: Rng, events: FightEvent[]) {
  const a = s[by], d = s[other(by)];
  const attack = roll(rng, a, MOVE_STAT[move], atkTiming), defend = roll(rng, d, GUARD_STAT[guard], defTiming);
  const critical = attack.die === 20 && defend.die !== 20;
  const landed = critical || (attack.die !== 1 && attack.total > defend.total);
  const { hit, tick } = strengthOf(move, a.stats);
  const tired = 1 + Math.max(0, s.round - FIGHT.TIRED_FROM + 1) * FIGHT.TIRED_STEP;
  const force = (hit + (landed ? Math.max(0, attack.total - defend.total) * FIGHT.PER_MARGIN : 0)) * (critical ? FIGHT.CRITICAL : 1) * tired;
  const share = landed ? (guard === "brace" ? FIGHT.BRACE.broken : 1) : guard === "brace" ? FIGHT.BRACE.held : 0;
  const damage = Math.min(d.hp, share > 0 ? Math.max(1, Math.round(force * share)) : 0);
  d.hp -= damage;
  // Being tangled lasts through the attack it spoils and the next defense.
  const poisoned = landed && move === "venom" && d.hp > 0, tangled = landed && move === "web" && d.hp > 0;
  d.tangled = tangled || false;
  if (poisoned) d.poison = { left: FIGHT.VENOM.turns, tick };
  events.push({ type: "clash", by, move, guard, attack, defend, landed, critical, damage, poisoned, tangled, hp: d.hp });
  const credit = (k: StatKey, n: number) => { s.used[k] = Math.round(((s.used[k] ?? 0) + n) * 10) / 10; };
  if (by === "me" && landed) credit(MOVE_STAT[move], damage + (poisoned ? tick * FIGHT.VENOM.turns : 0) + (tangled ? 11 : 0));
  if (by === "foe") { if (!landed) credit(GUARD_STAT[guard], force * (1 - share)); else if (guard === "brace") credit("defense", force * (1 - share)); }
}

/** Poison bites at the start of its victim's turn. */
function startTurn(s: FightState, side: Side, events: FightEvent[]) {
  const f = s[side];
  if (!f.poison) return;
  const damage = Math.min(f.hp, f.poison.tick);
  f.hp -= damage;
  f.poison = f.poison.left > 1 ? { ...f.poison, left: f.poison.left - 1 } : null;
  events.push({ type: "poison", on: side, damage, hp: f.hp });
}

function over(s: FightState, events: FightEvent[]): boolean {
  if (s.me.hp > 0 && s.foe.hp > 0) return false;
  s.phase = "over"; s.incoming = null;
  events.push({ type: "over", winner: s.foe.hp <= 0 ? "me" : "foe" });
  return true;
}

function foeTurn(s: FightState, rng: Rng, events: FightEvent[]) {
  startTurn(s, "foe", events);
  if (over(s, events)) return;
  s.incoming = chooseMove(s.foe, s.me, rng); s.phase = "defend";
}
function myTurn(s: FightState, events: FightEvent[]) {
  startTurn(s, "me", events);
  if (over(s, events)) return;
  s.incoming = null; s.phase = "attack";
}

export function startFight(me: Stats, foe: Stats, rng: Rng): FightState {
  const first: Side = me.speed >= foe.speed ? "me" : "foe";
  const s: FightState = { me: fighter(me), foe: fighter(foe), round: 1, phase: "attack", incoming: null, used: {}, first };
  if (first === "foe") foeTurn(s, rng, []);
  return s;
}

/** Plays the player's part of one turn and everything that follows until they're needed again. */
export function act(state: FightState, choice: { move?: Move; guard?: Guard; timing: Timing }, rng: Rng): { state: FightState; events: FightEvent[] } {
  const s: FightState = structuredClone(state), events: FightEvent[] = [];
  if (s.phase === "attack") {
    if (!choice.move) throw new Error("Choose an attack.");
    strike(s, "me", choice.move, chooseGuard(s.foe, s.me, choice.move, rng), choice.timing, foeTiming(rng), rng, events);
    if (over(s, events)) return { state: s, events };
    if (s.first === "foe") s.round++;
    foeTurn(s, rng, events);
  } else if (s.phase === "defend") {
    if (!choice.guard || !s.incoming) throw new Error("Choose a defense.");
    strike(s, "foe", s.incoming, choice.guard, foeTiming(rng), choice.timing, rng, events);
    if (over(s, events)) return { state: s, events };
    if (s.first === "me") s.round++;
    myTurn(s, events);
  }
  return { state: s, events };
}
