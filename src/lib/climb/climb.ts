/**
 * The Climb: one spider against a line of other players' spiders, each tougher than the last.
 * Between fights it keeps its wounds and picks one upgrade. Nobody needs a spider or an account, and nothing is at stake:
 * no points, no effect on sparring or the Cup. That's why it can run entirely in the browser.
 *
 * The fights are the sparring fights (`_shared/spar-fight.ts`). This file only decides who's next and what carries over.
 * The numbers were set by simulating thousands of climbs: see climb.test.ts for what they have to keep true.
 */
import { act, startFight, type FightEvent, type FightState, type Guard, type Move, type Rng, type Timing } from "../../../supabase/functions/_shared/spar-fight.ts";
import type { Stats } from "../../../supabase/functions/_shared/tournament-engine.ts";

export interface ClimbSpider {
  id: string; owner_id: string; nickname: string; species: string; image_url: string; power_score: number;
  hit_points: number; damage: number; speed: number; defense: number; venom: number; webcraft: number; owner_name?: string;
}
export type UpgradeId = "meal" | "molt" | "fangs" | "venom" | "silk" | "legs" | "armor" | "ambush" | "trap" | "eyes" | "line";
export interface Upgrade { id: UpgradeId; name: string; what: string; /** True of real spiders. */ fact: string; once?: boolean }

export const CLIMB = {
  /** Share of its HP a spider gets back after each win, before any upgrade. */
  REST: 0.3,
  MEAL: 0.5,
  POINTS: 14,
  MOLT: 18,
  LINE_HP: 20,
  /** How much stronger than its real self each spider is, by how high up it sits. The first is a warm-up. */
  SCALE: (height: number) => (height === 1 ? 0.64 : 0.78 + 0.068 * (height - 2)),
  /** A weak spider meets weaker ones, so a starter gets a real climb too. Full strength from `even` up. */
  FAIR: { even: 315, least: 0.78 },
  /** How far up the league the next one comes from: 0 the weakest spider in it, 1 the strongest. */
  REACH: (height: number) => Math.min(0.96, 0.06 + 0.1 * (height - 1)),
} as const;

const P = CLIMB.POINTS;
export const UPGRADES: Record<UpgradeId, Upgrade> = {
  meal: { id: "meal", name: "A big meal", what: "Heal half your HP", fact: "One good meal can last a spider for weeks." },
  molt: { id: "molt", name: "Fresh molt", what: `+${CLIMB.MOLT} HP, now and for good`, fact: "Spiders grow by shedding their skin, and can regrow a lost leg." },
  fangs: { id: "fangs", name: "Sharper fangs", what: `+${P} Damage`, fact: "A funnel-web's fangs can go through a fingernail." },
  venom: { id: "venom", name: "Stronger venom", what: `+${P} Venom`, fact: "Nearly all spiders have venom. Very few can hurt a person." },
  silk: { id: "silk", name: "Tougher silk", what: `+${P} Webcraft`, fact: "Weight for weight, some spider silk is stronger than steel." },
  legs: { id: "legs", name: "Hydraulic legs", what: `+${P} Speed`, fact: "Spiders straighten their legs with pressure, not muscle." },
  armor: { id: "armor", name: "Thicker armor", what: `+${P} Defense`, fact: "A spider wears its skeleton on the outside." },
  ambush: { id: "ambush", name: "Sit and wait", what: "Strike first in every fight", fact: "A flattie spider can spin around and strike in an eighth of a second.", once: true },
  trap: { id: "trap", name: "A web in the way", what: "Every opponent starts out tangled", fact: "Many orbweavers build a new web every night.", once: true },
  eyes: { id: "eyes", name: "Eight good eyes", what: "The blue zone is half again as wide", fact: "A jumping spider can see almost all the way around itself.", once: true },
  line: { id: "line", name: "Safety line", what: `Survive one knockout with ${CLIMB.LINE_HP} HP`, fact: "Spiders trail a line of silk as they climb, in case they fall.", once: true },
};
const POINTS_TO: Partial<Record<UpgradeId, keyof Stats>> = { fangs: "damage", venom: "venom", silk: "webcraft", legs: "speed", armor: "defense" };

export interface Run {
  me: ClimbSpider; /** Its attributes now, upgrades included. */ stats: Stats;
  hp: number;
  /** How many it has beaten. */ beaten: ClimbSpider[];
  owned: UpgradeId[];
  foe: ClimbSpider; /** Who comes after this one, so an upgrade can be chosen with that in mind. */ next: ClimbSpider | null;
  fight: FightState; turn: number;
  offer: UpgradeId[] | null;
  over: boolean;
}

export const statsOf = (s: ClimbSpider): Stats => ({ hit_points: s.hit_points, damage: s.damage, speed: s.speed, defense: s.defense, venom: s.venom, webcraft: s.webcraft });
const scaled = (s: Stats, by: number) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Math.max(1, Math.round(v * by))])) as Stats;
const sum = (s: Stats) => s.hit_points + s.damage + s.speed + s.defense + s.venom + s.webcraft;
export const powerOf = sum;

const fairness = (me: ClimbSpider) => Math.max(CLIMB.FAIR.least, Math.min(1, sum(statsOf(me)) / CLIMB.FAIR.even));
/** The spider waiting at this height, as strong as it is up there. */
export function atHeight(s: ClimbSpider, height: number, me: ClimbSpider): ClimbSpider {
  const stats = scaled(statsOf(s), CLIMB.SCALE(height) * fairness(me));
  return { ...s, ...stats, power_score: sum(stats) };
}

/** Who's next. `field` is every spider in the league; nobody is met twice, and nobody meets their own. */
export function pickFoe(field: ClimbSpider[], height: number, me: ClimbSpider, met: ClimbSpider[], rng: Rng): ClimbSpider {
  const used = new Set([me.id, ...met.map((m) => m.id)]), last = met[met.length - 1];
  const open = field.filter((s) => !used.has(s.id) && s.power_score > 0);
  const others = open.filter((s) => s.owner_id !== me.owner_id), from = (others.length ? others : open.length ? open : field).slice().sort((a, b) => a.power_score - b.power_score || a.id.localeCompare(b.id));
  const mid = Math.round(CLIMB.REACH(height) * (from.length - 1)), near = from.slice(Math.max(0, mid - 6), mid + 7);
  const fresh = last ? near.filter((s) => s.species !== last.species && s.owner_id !== last.owner_id) : near;
  const pool = fresh.length ? fresh : near;
  return atHeight(pool[Math.floor(rng() * pool.length)], height, me);
}

function enter(run: Omit<Run, "fight" | "turn" | "offer" | "over">, rng: Rng): Run {
  // The very first move of a climb is always the player's: attacking explains itself, defending doesn't.
  const mine = !run.beaten.length || run.owned.includes("ambush");
  const fight = startFight(run.stats, { ...statsOf(run.foe), ...(mine && { speed: -1 }) }, rng);
  fight.foe.stats = statsOf(run.foe);
  fight.me.hp = Math.min(run.hp, fight.me.max);
  if (run.owned.includes("trap")) fight.foe.tangled = true;
  return { ...run, fight, turn: 0, offer: null, over: false };
}

export function startRun(me: ClimbSpider, field: ClimbSpider[], rng: Rng): Run {
  const stats = statsOf(me), foe = pickFoe(field, 1, me, [], rng);
  return enter({ me, stats, hp: Math.round(stats.hit_points), beaten: [], owned: [], foe, next: pickFoe(field, 2, me, [foe], rng) }, rng);
}

/** Three upgrades to choose from. One of them always helps a hurt spider, and none is a second copy of something that can't be doubled. */
export function offerUpgrades(run: Pick<Run, "owned" | "stats">, hp: number, rng: Rng): UpgradeId[] {
  const open = (Object.keys(UPGRADES) as UpgradeId[]).filter((id) => !(UPGRADES[id].once && run.owned.includes(id)) && !(id === "meal" && hp >= run.stats.hit_points * 0.75));
  const out: UpgradeId[] = [];
  if (hp < run.stats.hit_points * 0.5) out.push(rng() < 0.6 ? "meal" : "molt");
  while (out.length < 3) {
    const left = open.filter((id) => !out.includes(id));
    out.push(left[Math.floor(rng() * left.length)]);
  }
  return out;
}

export interface RunTurn { run: Run; events: FightEvent[]; /** The safety line caught it. */ saved: boolean }

/** One turn of the fight in hand, and what follows from it. */
export function playTurn(run: Run, choice: { move?: Move; guard?: Guard; timing: Timing }, rng: Rng): RunTurn {
  const { state, events } = act(run.fight, choice, rng);
  const turn = run.turn + 1;
  if (state.phase !== "over") return { run: { ...run, fight: state, turn }, events, saved: false };
  if (state.foe.hp > 0 && run.owned.includes("line")) {
    // A knockout always comes on the opponent's move or from poison at the start of ours, so it's our attack next.
    const fight: FightState = { ...state, me: { ...state.me, hp: Math.min(CLIMB.LINE_HP, state.me.max), poison: null }, phase: "attack", incoming: null };
    return { run: { ...run, owned: run.owned.filter((u) => u !== "line"), fight, turn }, events: events.filter((e) => e.type !== "over"), saved: true };
  }
  if (state.foe.hp > 0) return { run: { ...run, fight: state, turn, over: true }, events, saved: false };
  const hp = Math.min(run.stats.hit_points, state.me.hp + Math.round(run.stats.hit_points * CLIMB.REST));
  return { run: { ...run, fight: state, turn, hp, beaten: [...run.beaten, run.foe], offer: offerUpgrades(run, hp, rng) }, events, saved: false };
}

/** What a spider looks like with one more upgrade. */
export function withUpgrade(stats: Stats, hp: number, id: UpgradeId): { stats: Stats; hp: number } {
  const to = POINTS_TO[id];
  if (to) return { stats: { ...stats, [to]: stats[to] + P }, hp };
  if (id === "molt") return { stats: { ...stats, hit_points: stats.hit_points + CLIMB.MOLT }, hp: hp + CLIMB.MOLT };
  if (id === "meal") return { stats, hp: Math.min(stats.hit_points, hp + Math.round(stats.hit_points * CLIMB.MEAL)) };
  return { stats, hp };
}

/** Takes an upgrade and steps up to the next spider. */
export function climbOn(run: Run, id: UpgradeId, field: ClimbSpider[], rng: Rng): Run {
  const { stats, hp } = withUpgrade(run.stats, run.hp, id), met = [...run.beaten, ...(run.next ? [run.next] : [])];
  const foe = run.next ?? pickFoe(field, run.beaten.length + 1, run.me, run.beaten, rng);
  return enter({ me: run.me, stats, hp, beaten: run.beaten, owned: [...run.owned, id], foe, next: pickFoe(field, run.beaten.length + 2, run.me, met, rng) }, rng);
}
