import type { CupResult } from "@/lib/cupAward";
import { cupWeekLabel, weekLabel, type GameWeek, type Match, type Participant } from "@/lib/tournament";
import type { ShareMoment } from "./moments";

/** How long a win still counts as news. */
const RECENT = 6 * 86400000;

export function championMoment(week: GameWeek | null, champ: Participant | undefined, result: CupResult | null, me: string | undefined): ShareMoment | null {
  if (!week || !champ) return null;
  return {
    kind: "champion", cupId: week.id, week: result ? cupWeekLabel(result.week) : weekLabel(week).replace(/^W/, "w"), result, name: champ.name, species: champ.species, image_url: champ.image_url, power: champ.power,
    owner: champ.owner_name, mine: !!me && champ.owner_id === me, recent: !!week.published_at && Date.now() - new Date(week.published_at).getTime() < RECENT,
  };
}

export function matchMoment(match: Match, a: Participant, b: Participant, stage: string, week: GameWeek | null, me: string | undefined): ShareMoment | null {
  if (!week || week.is_test || !match.winner_id) return null;
  const side = (p: Participant) => ({ id: p.spider_id, name: p.name, image_url: p.image_url, power: p.power, mine: !!me && p.owner_id === me });
  const aWon = match.winner_id === a.id, wins = (s: "a" | "b") => match.rounds.filter((r) => r.winner === s).length;
  return { kind: "match", matchId: match.id, cupId: week.id, week: weekLabel(week).replace(/^W/, "w"), stage, winner: side(aWon ? a : b), loser: side(aWon ? b : a), score: [wins("a"), wins("b")] };
}
