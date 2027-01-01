import { makeRng } from "../../../supabase/functions/_shared/tournament-engine.ts";
import type { ClimbSpider } from "./climb.ts";

type Skill = "damage" | "speed" | "defense" | "venom" | "webcraft";
/** What each attribute usually is, so "strong for a spider" means the same for venom as it does for silk. */
const USUAL: Record<Skill, number> = { damage: 45, speed: 59, defense: 53, venom: 24, webcraft: 57 };
const STYLE: Record<Skill, string> = {
  webcraft: "Tangles them in silk first", speed: "Strikes early and dodges well", venom: "Strong venom that keeps on working", damage: "Bites hard", defense: "Hard to hurt",
};
/** What a spider is best at, next to other spiders. */
export const bestAt = (s: ClimbSpider): Skill => (Object.keys(USUAL) as Skill[]).reduce((a, b) => (s[b] / USUAL[b] > s[a] / USUAL[a] ? b : a));
export const styleOf = (s: ClimbSpider) => STYLE[bestAt(s)];

/**
 * Three spiders to borrow, from the league's latest catches: one that works with silk, one that's fast, one with the most bite or venom.
 * They're evenly matched, and the same three all day.
 */
export function lendersFor(latest: ClimbSpider[], day: string): ClimbSpider[] {
  const rng = makeRng(`lenders:${day}`), fair = latest.filter((s) => s.power_score >= 285 && s.power_score <= 345 && !/unidentified|unverified/i.test(s.species)), from = fair.length >= 3 ? fair : latest;
  const out: ClimbSpider[] = [];
  const take = (rank: (s: ClimbSpider) => number) => {
    const owners = new Set(out.map((s) => s.owner_id)), kinds = new Set(out.map((s) => s.species)), styles = new Set(out.map(bestAt));
    const open = from.filter((s) => !out.includes(s) && !kinds.has(s.species)).sort((a, b) => rank(b) - rank(a) || a.id.localeCompare(b.id));
    // Three ways to play matters most, then three different players. A few people have caught most of the false widows.
    const different = open.filter((s) => !styles.has(bestAt(s))), by = (list: ClimbSpider[]) => list.filter((s) => !owners.has(s.owner_id));
    const pool = [by(different), different, by(open), open].find((list) => list.length)?.slice(0, 5) ?? [];
    if (pool.length) out.push(pool[Math.floor(rng() * pool.length)]);
  };
  take((s) => s.webcraft); take((s) => s.speed + s.damage - s.webcraft); take((s) => s.venom * 1.5 + s.damage - s.speed / 2);
  return out;
}
