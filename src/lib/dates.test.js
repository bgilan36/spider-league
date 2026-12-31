import test from "node:test";
import assert from "node:assert/strict";
import { ago, catchDate, weekStartIso } from "./dates.ts";

test("the week starts on Monday at midnight Pacific, all the way through Sunday night", () => {
  const week = "2026-12-28T08:00:00.000Z";
  for (const t of ["2026-12-28T08:00:00Z", "2026-12-30T21:00:00Z", "2027-01-03T20:00:00Z", "2027-01-04T07:59:59Z"]) assert.equal(weekStartIso(new Date(t)), week, t);
  assert.equal(weekStartIso(new Date("2027-01-04T08:00:00Z")), "2027-01-04T08:00:00.000Z");
});

test("weeks with a clock change still start at midnight", () => {
  assert.equal(weekStartIso(new Date("2026-11-01T20:00:00Z")), "2026-10-26T07:00:00.000Z", "clocks go back that Sunday");
  assert.equal(weekStartIso(new Date("2026-03-08T20:00:00Z")), "2026-03-02T08:00:00.000Z", "clocks go forward that Sunday");
});

test("dates only mention the year when it isn't this one", () => {
  const now = new Date("2026-12-30T20:00:00Z");
  assert.equal(catchDate("2026-12-29T20:00:00Z", now), "Dec 29");
  assert.equal(catchDate("2025-12-29T20:00:00Z", now), "Dec 29, 2025");
  assert.equal(catchDate("nonsense", now), "");
});

test("times read the way people say them", () => {
  const now = new Date(2026, 11, 30, 15, 0);
  const at = (...a) => new Date(...a).toISOString();
  assert.equal(ago(at(2026, 11, 30, 14, 59, 40), now), "just now");
  assert.equal(ago(at(2026, 11, 30, 14, 59), now), "1 minute ago");
  assert.equal(ago(at(2026, 11, 30, 12, 0), now), "3 hours ago");
  assert.equal(ago(at(2026, 11, 29, 9, 0), now), "yesterday");
  assert.equal(ago(at(2026, 11, 26, 9, 0), now), "4 days ago");
  assert.equal(ago(at(2026, 10, 1, 9, 0), now), "Nov 1");
  assert.equal(ago("nonsense", now), "");
});
