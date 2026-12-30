/**
 * A Spider Cup match: best of three dice fights, played by the spiders themselves under the sparring rules.
 * Every roll is kept, so any match can be replayed on paper and explained. Pure and deterministic.
 */
import { act, chooseGuard, chooseMove, foeTiming, GUARDS, MOVES, startFight, type FightEvent, type FightState, type Guard, type Move, type Rng, type Roll, type Side } from "./spar-fight.ts";
import type { StatKey } from "./tournament-config.ts";
import type { Stats } from "./tournament-engine.ts";

/** One fight to zero HP. `log` is the compact form of its events; read it with `boutEvents`. */
export interface Bout {
  winner: "a" | "b";
  /** The attribute that did the most for the winner. */
  attribute: StatKey;
  first: "a" | "b";
  max: [number, number];
  hp: [number, number];
  turns: number;
  log: number[][];
  /** HP left, under the names older pages read. */
  a_value: number; b_value: number; a_strength: number; b_strength: number;
}
export interface Corner { name: string; power: number; stats: Stats }

const packRoll = (r: Roll) => [r.die, r.bonus, r.timing, r.tangled];
const pack = (e: FightEvent): number[] | null =>
  e.type === "clash" ? [0, e.by === "me" ? 0 : 1, MOVES.indexOf(e.move), GUARDS.indexOf(e.guard), ...packRoll(e.attack), ...packRoll(e.defend), (e.landed ? 1 : 0) | (e.critical ? 2 : 0) | (e.poisoned ? 4 : 0) | (e.tangled ? 8 : 0), e.damage, e.hp]
  : e.type === "poison" ? [1, e.on === "me" ? 0 : 1, e.damage, e.hp] : null;
const roll = (v: number[]): Roll => ({ die: v[0], bonus: v[1], timing: v[2], tangled: v[3], total: v[0] + v[1] + v[2] + v[3] });

/** The bout's events. "me" is spider a, "foe" is spider b. */
export function boutEvents(b: Pick<Bout, "log">): Exclude<FightEvent, { type: "over" }>[] {
  return b.log.map((v) => {
    const side: Side = v[1] === 0 ? "me" : "foe";
    if (v[0] === 1) return { type: "poison", on: side, damage: v[2], hp: v[3] };
    const f = v[12];
    return { type: "clash", by: side, move: MOVES[v[2]] as Move, guard: GUARDS[v[3]] as Guard, attack: roll(v.slice(4, 8)), defend: roll(v.slice(8, 12)), landed: !!(f & 1), critical: !!(f & 2), poisoned: !!(f & 4), tangled: !!(f & 8), damage: v[13], hp: v[14] };
  });
}

export interface Tally {
  dealt: Record<Move, number>; poison: number; total: number;
  tried: Record<Move, number>; landed: Record<Move, number>;
  faced: number; dodged: number; held: number; softened: number;
  dice: number; rolls: number; criticals: number; ones: number; tangles: number;
}
const none = (): Record<Move, number> => ({ bite: 0, venom: 0, web: 0, wrap: 0, pounce: 0 });
const empty = (): Tally => ({ dealt: none(), poison: 0, total: 0, tried: none(), landed: none(), faced: 0, dodged: 0, held: 0, softened: 0, dice: 0, rolls: 0, criticals: 0, ones: 0, tangles: 0 });

/** What each side did across some bouts: [a, b]. */
export function tally(bouts: Pick<Bout, "log">[]): [Tally, Tally] {
  const t: [Tally, Tally] = [empty(), empty()];
  for (const b of bouts) for (const e of boutEvents(b)) {
    if (e.type === "poison") { const by = t[e.on === "me" ? 1 : 0]; by.poison += e.damage; by.dealt.venom += e.damage; by.total += e.damage; continue; }
    const i = e.by === "me" ? 0 : 1, by = t[i], to = t[1 - i];
    by.tried[e.move]++; to.faced++;
    by.dice += e.attack.die; by.rolls++; to.dice += e.defend.die; to.rolls++;
    if (e.attack.die === 1) by.ones++;
    if (e.critical) by.criticals++;
    if (e.landed) { by.landed[e.move]++; if (e.guard === "brace") to.softened++; } else if (e.guard === "dodge") to.dodged++; else to.held++;
    if (e.tangled) by.tangles++;
    by.dealt[e.move] += e.damage; by.total += e.damage;
  }
  return t;
}

function decidedBy(t: Tally): StatKey {
  const scores: [StatKey, number][] = [["damage", t.dealt.bite], ["venom", t.dealt.venom], ["webcraft", t.dealt.web + t.dealt.wrap + t.tangles * 11], ["speed", t.dealt.pounce + t.dodged * 20], ["defense", t.held * 15 + t.softened * 8]];
  return scores.sort((x, y) => y[1] - x[1])[0][0];
}

export function playBout(a: Stats, b: Stats, rng: Rng): Bout {
  // An even race for the first strike is a coin toss, so neither side of the bracket has an edge.
  const edge = a.speed === b.speed && rng() < 0.5 ? 0.01 : 0;
  let s: FightState = startFight(a, { ...b, speed: b.speed + edge }, rng);
  const first = s.first === "me" ? "a" : "b", log: number[][] = [];
  while (s.phase !== "over") {
    const timing = foeTiming(rng);
    const r = act(s, s.phase === "attack" ? { move: chooseMove(s.me, s.foe, rng), timing } : { guard: chooseGuard(s.me, s.foe, s.incoming!, rng), timing }, rng);
    for (const e of r.events) { const p = pack(e); if (p) log.push(p); }
    s = r.state;
  }
  const winner = s.foe.hp <= 0 ? "a" : "b";
  const hp: [number, number] = [s.me.hp, s.foe.hp];
  return { winner, attribute: decidedBy(tally([{ log }])[winner === "a" ? 0 : 1]), first, max: [s.me.max, s.foe.max], hp, turns: s.round, log, a_value: hp[0], b_value: hp[1], a_strength: hp[0], b_strength: hp[1] };
}

export function playMatch(a: Stats, b: Stats, rng: Rng, toWin = 2): { bouts: Bout[]; score: [number, number] } {
  const bouts: Bout[] = [], score: [number, number] = [0, 0];
  while (score[0] < toWin && score[1] < toWin) { const x = playBout(a, b, rng); bouts.push(x); score[x.winner === "a" ? 0 : 1]++; }
  return { bouts, score };
}

const one = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const VERB: Record<Move, string> = { bite: "bite", venom: "use its venom", web: "land a web", wrap: "wrap it in silk", pounce: "pounce" };

/** Two or three plain sentences on why the winner won, strongest reason first. */
export function whyItWon(a: Corner, b: Corner, bouts: Bout[]): string[] {
  const wonA = bouts.filter((x) => x.winner === "a").length * 2 > bouts.length;
  const [ta, tb] = tally(bouts);
  const [W, L, w, l, i] = wonA ? [a, b, ta, tb, 0] : [b, a, tb, ta, 1];
  const [wn, ln] = [W.name, L.name];
  const top = (Object.keys(w.dealt) as Move[]).sort((x, y) => w.dealt[y] - w.dealt[x])[0];
  const of = (n: number) => (n === w.total ? `all ${n} points it dealt` : `${n} of the ${w.total} points it dealt`);
  const lead = top === "bite" ? `${wn}'s bite did the damage: ${of(w.dealt.bite)}.`
    : top === "venom" ? `${wn}'s venom did the damage: ${of(w.dealt.venom)}${w.poison ? `, ${w.poison} of them from poison` : ""}.`
    : top === "wrap" ? `${wn}'s wraps did the damage: ${of(w.dealt.wrap)}.`
    : top === "pounce" ? `${wn}'s pounces did the damage: ${of(w.dealt.pounce)}.`
    : `${wn}'s webs did the damage: ${of(w.dealt.web)}${w.tangles ? `, and they tangled ${ln} ${times(w.tangles)}` : ""}.`;

  const more: [number, string][] = [];
  const stopW = (w.dodged + w.held) / Math.max(1, w.faced), stopL = (l.dodged + l.held) / Math.max(1, l.faced);
  if (stopW - stopL > 0.12) more.push([(stopW - stopL) * 4, `${wn} dodged or held off ${w.dodged + w.held} of ${w.faced} attacks. ${ln} stopped ${l.dodged + l.held} of ${l.faced}.`]);
  const maxW = bouts[0].max[i], maxL = bouts[0].max[1 - i];
  if (maxW >= maxL * 1.2) more.push([(maxW / maxL - 1) * 1.6, `It could take more punishment: ${maxW} HP to ${ln}'s ${maxL}.`]);
  const luck = w.dice / Math.max(1, w.rolls) - l.dice / Math.max(1, l.rolls);
  if (luck >= 1.4) more.push([luck / 3.2, `The dice were on its side. Its rolls averaged ${one(w.dice / w.rolls)}, ${ln}'s ${one(l.dice / l.rolls)}.`]);
  if (luck <= -1.4) more.push([-luck / 4, `It won with the worse dice: its rolls averaged ${one(w.dice / w.rolls)}, ${ln}'s ${one(l.dice / l.rolls)}.`]);
  if (w.criticals >= 2) more.push([0.35 + w.criticals * 0.12, `It rolled ${w.criticals} critical hits.`]);
  const gap = W.power - L.power;
  if (gap >= 25) more.push([gap / 95, `It was the stronger spider on paper, by ${gap} Power.`]);
  if (gap <= -12) more.push([0.5 + -gap / 80, `On paper ${ln} was the favorite, by ${-gap} Power.`]);
  const fav = (Object.keys(l.tried) as Move[]).sort((x, y) => l.tried[y] - l.tried[x])[0];
  if (l.tried[fav] >= 4 && l.landed[fav] / l.tried[fav] < 0.4) more.push([0.9 - l.landed[fav] / l.tried[fav], `${ln} tried to ${VERB[fav]} ${l.tried[fav]} times and it worked ${l.landed[fav] === 0 ? "none of them" : `only ${times(l.landed[fav])}`}.`]);
  const last = bouts[bouts.length - 1];
  if (bouts.length === 3 && last.hp[i] <= last.max[i] * 0.25) more.push([0.95, `It came down to the last bout, and ${wn} finished with ${last.hp[i]} HP left.`]);
  return [lead, ...more.sort((x, y) => y[0] - x[0]).slice(0, 2).map((m) => m[1])];
}
