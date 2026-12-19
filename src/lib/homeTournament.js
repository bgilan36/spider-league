/** Presentation only: never changes tournament outcomes or acknowledgement. */
export function tournamentCelebrationEndsAt(week) {
  if (!week || week.status !== "published" || week.is_test || week.no_cup_reason || !week.champion_spider_id) return null;
  const completed = Date.parse(week.published_at);
  return Number.isFinite(completed) ? new Date(completed + 24 * 60 * 60 * 1000).toISOString() : null;
}

export function isRecentTournament(week, now = Date.now()) {
  const end = tournamentCelebrationEndsAt(week);
  return !!end && now >= Date.parse(week.published_at) && now < Date.parse(end);
}