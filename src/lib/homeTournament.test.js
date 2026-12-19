import assert from "node:assert/strict";
import test from "node:test";
import { isRecentTournament, tournamentCelebrationEndsAt } from "./homeTournament.js";

const week = { status: "published", is_test: false, no_cup_reason: null, champion_spider_id: "real-champion", published_at: "2026-12-14T01:02:00Z" };
const completed = Date.parse(week.published_at);
test("celebration lasts exactly 24 hours from completion", () => {
  assert.equal(tournamentCelebrationEndsAt(week), "2026-12-15T01:02:00.000Z");
  assert.equal(isRecentTournament(week, completed - 1), false);
  assert.equal(isRecentTournament(week, completed), true);
  assert.equal(isRecentTournament(week, completed + 86400000 - 1), true);
  assert.equal(isRecentTournament(week, completed + 86400000), false);
});
test("test, skipped, unfinished, and undated tournaments never celebrate", () => {
  for (const change of [{ is_test: true }, { no_cup_reason: "Not enough entrants" }, { status: "open" }, { champion_spider_id: null }, { published_at: null }, { published_at: "invalid" }]) {
    assert.equal(isRecentTournament({ ...week, ...change }, completed), false);
  }
});