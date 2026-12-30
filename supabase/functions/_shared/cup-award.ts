/**
 * The one rule for who gets the gold web, used by the website and by link previews.
 *
 * The official result is the week's own record in `game_weeks`, which only the server can write:
 * `status`, `published_at` and `champion_spider_id`. Everything that shows the crown asks here,
 * so a score lead, first place, a locked week or a sparring win can never earn it.
 */

export interface CupWeek {
  id: string;
  status: string;
  published_at: string | null;
  is_test: boolean;
  no_cup_reason: string | null;
  champion_spider_id: string | null;
  starts_at: string;
  display_name: string | null;
}
interface CupEntrant { id: string; spider_id: string | null; owner_id: string | null }
export interface CupBracket { type: string; week_id: string; champion_participant_id: string | null; participants: CupEntrant[] | null }
export interface CupTrophy { kind: string; week_id: string; spider_id: string; user_id: string | null }

/** A Cup's verified winner. Only `cupResult` and `trophyResult` make one. */
export interface CupResult {
  cupId: string;
  winnerSpiderId: string;
  winnerOwnerId: string;
  winnerParticipantId: string | null;
  week: Pick<CupWeek, "starts_at" | "display_name">;
}

/** Is this a finished, real Cup with a recorded winner? */
export function isFinalCup(week: Partial<CupWeek> | null | undefined): week is CupWeek {
  return !!week?.id && week.status === "published" && !!week.published_at && week.is_test === false && !week.no_cup_reason && !!week.champion_spider_id;
}

/**
 * The verified winner of one Cup, or null.
 * The bracket has to name the same spider as the week does. If the two disagree, or either is missing, nobody is crowned.
 */
export function cupResult(week: CupWeek | null | undefined, bracket: CupBracket | null | undefined): CupResult | null {
  if (!isFinalCup(week) || !bracket || bracket.type !== "global" || bracket.week_id !== week.id || !bracket.champion_participant_id) return null;
  const winner = (bracket.participants ?? []).find((p) => p.id === bracket.champion_participant_id);
  if (!winner?.owner_id || !winner.spider_id || winner.spider_id !== week.champion_spider_id) return null;
  return { cupId: week.id, winnerSpiderId: winner.spider_id, winnerOwnerId: winner.owner_id, winnerParticipantId: winner.id, week: { starts_at: week.starts_at, display_name: week.display_name ?? null } };
}

/**
 * The same check for a stored trophy: it only counts while the week still names that spider,
 * so a corrected result takes the crown away from the old winner.
 */
export function trophyResult(trophy: CupTrophy | null | undefined, week: CupWeek | null | undefined): CupResult | null {
  if (!isFinalCup(week) || trophy?.kind !== "global_cup" || trophy.week_id !== week.id || !trophy.user_id || trophy.spider_id !== week.champion_spider_id) return null;
  return { cupId: week.id, winnerSpiderId: trophy.spider_id, winnerOwnerId: trophy.user_id, winnerParticipantId: null, week: { starts_at: week.starts_at, display_name: week.display_name ?? null } };
}

/** Does this row belong to the winner of the Cup on screen? Compares IDs, never names or ranks. */
export function isCupWinner(result: CupResult | null | undefined, row: { cupId: string | null | undefined; spiderId?: string | null; ownerId?: string | null; participantId?: string | null }): boolean {
  if (!result || !row.cupId || result.cupId !== row.cupId) return false;
  if (row.participantId) return result.winnerParticipantId === row.participantId;
  if (row.spiderId) return result.winnerSpiderId === row.spiderId;
  return !!row.ownerId && result.winnerOwnerId === row.ownerId;
}

/** The Monday a week belongs to, as YYYY-MM-DD in the league's timezone. Ties a leaderboard week to its Cup. */
export function cupMonday(startsAt: string): string | null {
  const t = new Date(startsAt);
  return Number.isNaN(t.getTime()) ? null : t.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
}
