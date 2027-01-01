/**
 * What a share says. Every place in the app that can be shared builds one ShareMoment,
 * and this turns it into the words, the link and the contents of the picture.
 * Nothing here draws or touches the network, so it can be tested on its own.
 *
 * Two rules: a share never says where a spider was found, and it never names another player outside a published Cup.
 */
import type { CupResult } from "../../../supabase/functions/_shared/cup-award.ts";
import { PROPER } from "../../../supabase/functions/_shared/proper-names.ts";
import { splitSpecies } from "../species.js";

const ORIGIN = "https://spiderleague.app";

export interface ShareSpider {
  id: string; nickname: string; species: string; image_url: string; power_score: number; rarity?: string | null;
  hit_points?: number; damage?: number; speed?: number; defense?: number; venom?: number; webcraft?: number;
}
interface Fighter { id: string | null; name: string; image_url: string | null; power: number; mine?: boolean }

export type ShareMoment =
  | { kind: "catch"; spider: ShareSpider; first?: boolean; /** How many kinds this player has found, when this one is new. */ kinds?: number; inCup?: boolean }
  | { kind: "spider"; spider: ShareSpider; mine: boolean; wins?: number; titles?: CupResult[]; titleWeek?: string }
  | { kind: "spar"; mine: ShareSpider; foe: ShareSpider; rounds: number; hpLeft: number; hpMax: number; gains?: [string, number][] }
  | { kind: "climb"; spider: ShareSpider; /** False for a borrowed one. */ mine: boolean; beaten: number }
  | { kind: "lineup"; spiders: ShareSpider[]; cupId: string; locksAt: string; locked?: boolean }
  | { kind: "match"; matchId: string; cupId: string; week: string; stage: string; winner: Fighter; loser: Fighter; score: [number, number] }
  | { kind: "champion"; cupId: string; week: string; result: CupResult | null; name: string; species: string; image_url: string | null; power: number; owner?: string | null; mine: boolean; /** Published in the last week. */ recent?: boolean }
  | { kind: "dex"; found: number; total: number; photos: string[]; latest?: string | null }
  | { kind: "rank"; rank: number; score: number; spiders: number; top: { nickname: string; image_url: string; power_score: number } | null; /** "this week's" and so on. Empty for all time. */ period?: string }
  | { kind: "invite"; spiders: ShareSpider[] };

export interface ShareWords { title: string; text: string; url: string; file: string }

/** What goes on the picture. The same contents fill the tall and the wide version. */
export interface CardSpec {
  hero:
    | { type: "photo"; src: string | null }
    | { type: "strips"; items: { src: string | null; name?: string; power?: number }[] }
    | { type: "duel"; winner: Fighter; loser: Fighter; badge: string }
    | { type: "mosaic"; srcs: string[]; total: number };
  tag?: string;
  headline: string;
  sub?: string;
  /** Latin names are set in italics. */
  italic?: boolean;
  line?: string;
  power?: { value: number; rarity?: string | null };
  stats?: [string, number, string][];
  progress?: [number, number];
  /** A very large figure laid over the photo. */
  big?: string;
  /** The verified Cup result. Only this turns anything gold. */
  crown?: { result: CupResult; week: string; full?: boolean };
  foot: string;
}

/* ---------- words ---------- */

/** A common name as it reads inside a sentence: "bold jumping spider", but "Carolina wolf spider". */
export function inSentence(name: string): string {
  return name.split(" ").map((w) => (PROPER.has(w.toLowerCase()) ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join(" ");
}
/** Older entries are plural: "Orbweavers", "Widow Spiders". */
const singular = (name: string) => name.replace(/(spider|weaver|widow|jumper|recluse|tarantula)s$/i, "$1");
const article = (words: string) => (/^[aeiou]/i.test(words) ? `an ${words}` : `a ${words}`);

/** "a bold jumping spider", or null while nobody knows what it is. */
export function kindOf(species: string): { name: string; known: boolean; common: string; latin: string } {
  const s = splitSpecies(species);
  const known = s.level !== "unknown" || !/^not identified/i.test(s.common);
  const common = singular(s.common);
  return { known, common: known ? common : "Still being identified", latin: known ? s.scientific : "", name: known ? inSentence(common) : "mystery spider" };
}

const list = (names: string[]) => (names.length < 2 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
const ordinal = (v: number) => `${v}${v % 100 > 10 && v % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][v % 10] ?? "th"}`;
const n = (v: number) => v.toLocaleString("en-US");
const slug = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "spider";
/** "in the final", "in the Final Four", "in the Round of 32". */
const inStage = (stage: string) => `in the ${stage === "Final" ? "final" : stage}`;
/** A gap in Power big enough that the weaker spider winning is news. */
const UPSET = 20;

/** Calendar days from now until the Cup locks, by the league's clock. */
export function daysToLock(locksAt: string, now: Date = new Date()): number {
  const day = (d: Date) => Date.parse(d.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }));
  return Math.round((day(new Date(locksAt)) - day(now)) / 86400000);
}
const lockDate = (locksAt: string) => new Date(locksAt).toLocaleDateString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric" });

/** Short link to a spider. /s/ is for the sharer's own, and whoever joins from it counts as their invite. */
export const spiderLink = (id: string, mine: boolean) => (`${ORIGIN}/${mine ? "s" : "spider"}/${id.slice(0, 8)}`);
const home = (me: string | null | undefined, path = "/") => `${ORIGIN}${path}${me ? `?ref=${me}` : ""}`;

function times(k: number) { return k === 1 ? "" : k === 2 ? " twice" : ` ${k} times`; }

export function wordsFor(m: ShareMoment, me?: string | null, now: Date = new Date()): ShareWords {
  switch (m.kind) {
    case "catch": {
      const { spider: s } = m, k = kindOf(s.species), what = article(k.name);
      const cup = m.inCup ? " It's in this Sunday's Spider Cup." : "";
      const text = m.first ? `I found my first spider for Spider League. Meet ${s.nickname}, ${what}.`
        : m.kinds && k.known ? `New one for my collection: ${what}. Meet ${s.nickname}, ${s.power_score} Power.${m.kinds > 1 ? ` That's ${m.kinds} different kinds so far.` : ""}`
        : `Just found ${what}. Meet ${s.nickname}, ${s.power_score} Power.`;
      return { title: `Meet ${s.nickname}`, text: text + cup, url: spiderLink(s.id, true), file: `${slug(s.nickname)}-new-catch` };
    }
    case "spider": {
      const { spider: s } = m, k = kindOf(s.species), won = m.titles?.length ?? 0;
      const text = won ? `${s.nickname}, ${m.mine ? `my ${k.name}` : article(k.name)}, has won the Spider Cup${times(won)}.`
        : m.mine ? `Meet ${s.nickname}, my ${k.name}. ${s.power_score} Power${(m.wins ?? 0) >= 3 ? ` and ${m.wins} wins` : ""}.`
        : `Look at this ${k.name} on Spider League. That's ${s.nickname}, ${s.power_score} Power.`;
      return { title: `Meet ${s.nickname}`, text, url: spiderLink(s.id, m.mine), file: slug(s.nickname) };
    }
    case "spar": {
      const a = m.mine, b = m.foe, gap = b.power_score - a.power_score;
      const how = gap >= UPSET ? `${a.nickname} just beat ${b.nickname}, ${a.power_score} Power against ${b.power_score}.`
        : m.hpLeft > 0 && m.hpLeft <= m.hpMax * 0.12 ? `${a.nickname} just beat ${b.nickname} with ${m.hpLeft} HP left.`
        : `${a.nickname} just beat ${b.nickname} in ${m.rounds === 1 ? "one round" : `${m.rounds} rounds`}.`;
      return { title: `${a.nickname} beat ${b.nickname}`, text: `${how} Got a spider that can take it?`, url: spiderLink(a.id, true), file: `${slug(a.nickname)}-beat-${slug(b.nickname)}`.slice(0, 60) };
    }
    case "climb": {
      const s = m.spider, k = kindOf(s.species), who = m.mine ? `${s.nickname}, my ${k.name},` : `${s.nickname}, ${article(k.name)},`;
      return { title: `${m.beaten} in a row on the Climb`, text: `${who} beat ${m.beaten === 1 ? "1 spider" : `${m.beaten} spiders in a row`} on the Climb. How many can you beat? No account needed.`, url: home(me, "/climb"), file: `the-climb-${m.beaten}` };
    }
    case "lineup": {
      const names = m.spiders.map((s) => s.nickname), who = `${list(names)} ${names.length === 1 ? "is" : "are"}`, days = daysToLock(m.locksAt, now);
      const text = m.locked ? `${who} locked in for the Spider Cup. Results come out soon after 5 pm Pacific.`
        : days <= 0 ? `${who} in tonight's Spider Cup. There's still time: find a spider before 5 pm Pacific and take ${names.length === 1 ? "it" : "them"} on.`
        : `${who} in this Sunday's Spider Cup. Find a spider by 5 pm Pacific on Sunday and take ${names.length === 1 ? "it" : "them"} on.`;
      return { title: "I'm in this week's Spider Cup", text, url: m.spiders[0] ? spiderLink(m.spiders[0].id, true) : home(me), file: "my-spider-cup-lineup" };
    }
    case "match": {
      const { winner: w, loser: l } = m, score = `${Math.max(...m.score)}–${Math.min(...m.score)}`, where = `${inStage(m.stage)} of the Spider Cup`;
      const surprise = l.power - w.power >= UPSET ? ` ${w.power} Power against ${l.power}.` : "";
      const text = l.mine && !w.mine ? `${l.name} went out to ${w.name}, ${score}, ${where}. Watch how it happened.`
        : `${w.mine && !l.mine ? `My spider ${w.name}` : w.name} beat ${l.name} ${score} ${where}.${surprise}`;
      return { title: `${w.name} beat ${l.name} ${score}`, text, url: `${ORIGIN}/cup/${m.cupId}?m=${m.matchId.slice(0, 8)}`, file: `${slug(w.name)}-beat-${slug(l.name)}`.slice(0, 60) };
    }
    case "champion": {
      const text = m.mine ? (m.recent ? `My spider ${m.name} just won the Spider Cup.` : `My spider ${m.name} won the Spider Cup, ${m.week}.`)
        : `${m.name}${m.owner ? `, caught by ${m.owner},` : ""} won the Spider Cup, ${m.week}. Watch how it got there.`;
      return { title: `${m.name} won the Spider Cup`, text, url: `${ORIGIN}/cup/${encodeURIComponent(m.cupId)}`, file: `spider-cup-${m.cupId.toLowerCase()}` };
    }
    case "dex": {
      const all = m.found >= m.total;
      const latest = m.latest ? kindOf(m.latest) : null;
      const text = `${all ? `I've found all ${m.total} of the common spiders of North America.` : `I've found ${m.found} of the ${m.total} common spiders of North America.`}${!all && latest?.known ? ` The latest is ${article(latest.name)}.` : ""}`;
      return { title: `${m.found} of ${m.total} spiders found`, text, url: home(me), file: "my-spider-finds" };
    }
    case "rank": {
      const board = m.period ? `${m.period} Spider League leaderboard` : "the Spider League leaderboard";
      const text = `I'm ${m.rank === 1 ? "first" : `number ${m.rank}`} on ${board} with ${m.spiders === 1 ? "one spider" : `${m.spiders} spiders`}.${m.top ? ` ${m.top.nickname} is my strongest, at ${m.top.power_score} Power.` : ""}`;
      return { title: `Number ${m.rank} on Spider League`, text, url: home(me), file: "my-spider-league-rank" };
    }
    case "invite":
      return { title: "Come find spiders with me", text: `I'm finding real spiders on Spider League. Photograph one this week and it's in Sunday's Cup${m.spiders.length ? " with mine" : ""}.`, url: home(me), file: "join-me-on-spider-league" };
  }
}

/* ---------- pictures ---------- */

const STATS: [keyof ShareSpider, string, string][] = [["hit_points", "HP", "hp"], ["damage", "Damage", "damage"], ["speed", "Speed", "speed"], ["defense", "Defense", "defense"], ["venom", "Venom", "venom"], ["webcraft", "Webcraft", "webcraft"]];
const statsOf = (s: ShareSpider): [string, number, string][] | undefined => (typeof s.hit_points === "number" ? STATS.map(([k, name, id]) => [name, Number(s[k]) || 0, id]) : undefined);
const FOOT = "A new Spider Cup every Sunday";

export function cardFor(m: ShareMoment, now: Date = new Date()): CardSpec {
  switch (m.kind) {
    case "catch": case "spider": {
      const s = m.spider, k = kindOf(s.species), title = m.kind === "spider" ? m.titles?.[0] : undefined, wins = m.kind === "spider" ? m.wins ?? 0 : 0;
      return {
        hero: { type: "photo", src: s.image_url }, headline: s.nickname, sub: k.common, line: k.latin || undefined, italic: true,
        tag: m.kind === "catch" ? (m.first ? "First catch" : m.kinds && k.known ? `${ordinal(m.kinds)} kind found` : "New catch") : title ? undefined : wins >= 3 ? `${wins} wins` : undefined,
        power: { value: s.power_score, rarity: s.rarity }, stats: statsOf(s),
        crown: title && m.kind === "spider" ? { result: title, week: m.titleWeek ?? "" } : undefined,
        foot: m.kind === "catch" && m.inCup ? "In this Sunday's Spider Cup" : FOOT,
      };
    }
    case "spar": {
      const { mine: a, foe: b } = m, gap = b.power_score - a.power_score;
      return {
        hero: { type: "duel", winner: { id: a.id, name: a.nickname, image_url: a.image_url, power: a.power_score }, loser: { id: b.id, name: b.nickname, image_url: b.image_url, power: b.power_score }, badge: "beat" },
        tag: gap >= UPSET ? "Upset" : m.hpLeft <= m.hpMax * 0.12 ? "By a thread" : "Sparring win", headline: `${a.nickname} wins`,
        sub: `${m.rounds === 1 ? "One round" : `${m.rounds} rounds`}, ${m.hpLeft} HP left`,
        line: m.gains?.length ? `Stronger for it: ${m.gains.map(([name, v]) => `+${v} ${name}`).join(", ")}` : undefined, foot: "Got a spider that can take it?",
      };
    }
    case "climb": {
      const s = m.spider, k = kindOf(s.species);
      return { hero: { type: "photo", src: s.image_url }, big: n(m.beaten), headline: m.beaten === 1 ? "spider beaten" : "spiders beaten in a row", sub: `${s.nickname}, ${article(k.name)}`, tag: "The Climb", foot: "How many can you beat?" };
    }
    case "lineup": {
      const days = daysToLock(m.locksAt, now);
      return {
        hero: { type: "strips", items: m.spiders.slice(0, 3).map((s) => ({ src: s.image_url, name: s.nickname, power: s.power_score })) },
        tag: m.locked ? "Locked in" : days <= 0 ? "Tonight" : `Sunday, ${lockDate(m.locksAt)}`, headline: "In the Spider Cup",
        sub: m.locked ? "Results come out soon after 5 pm Pacific" : "Got a tougher spider?",
        line: m.locked ? undefined : `Entries lock ${days <= 0 ? "today" : "Sunday"} at 5 pm Pacific`, foot: "Photograph one to enter",
      };
    }
    case "match": {
      const score = `${Math.max(...m.score)}–${Math.min(...m.score)}`, upset = m.loser.power - m.winner.power >= UPSET;
      return {
        hero: { type: "duel", winner: m.winner, loser: m.loser, badge: score }, tag: upset ? "Upset" : m.stage,
        headline: `${m.winner.name} wins`, sub: upset ? `${m.stage}, Spider Cup` : "Spider Cup", line: m.week.charAt(0).toUpperCase() + m.week.slice(1), foot: "Watch how it happened",
      };
    }
    case "champion": {
      const k = kindOf(m.species);
      return {
        hero: { type: "photo", src: m.image_url }, headline: m.name, sub: k.common, italic: true,
        line: m.owner ? `Caught by ${m.owner}` : undefined, tag: m.result ? undefined : `Winner, ${m.week}`,
        crown: m.result ? { result: m.result, week: m.week, full: true } : undefined, foot: FOOT,
      };
    }
    case "dex":
      return { hero: { type: "mosaic", srcs: m.photos, total: m.total }, headline: m.found >= m.total ? `All ${m.total} found` : `${m.found} of ${m.total} found`, sub: "The common spiders of North America", progress: [m.found, m.total], tag: "My Dex", foot: "How many can you find?" };
    case "rank":
      return { hero: { type: "photo", src: m.top?.image_url ?? null }, big: `#${n(m.rank)}`, headline: m.period ? "This week's leaderboard" : "On the leaderboard", sub: `${m.spiders === 1 ? "1 spider" : `${n(m.spiders)} spiders`}, ${n(m.score)} points`, line: m.top ? `Led by ${m.top.nickname}, ${m.top.power_score} Power` : undefined, foot: "Think you can catch up?" };
    case "invite":
      return { hero: m.spiders.length ? { type: "strips", items: m.spiders.slice(0, 3).map((s) => ({ src: s.image_url, name: s.nickname, power: s.power_score })) } : { type: "photo", src: null }, headline: "Come find spiders with me", sub: "Photograph one this week and it's in Sunday's Cup", foot: "Free to play" };
  }
}
