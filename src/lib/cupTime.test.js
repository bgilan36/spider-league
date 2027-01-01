import test from "node:test";
import assert from "node:assert/strict";
import { lockWords, nextLock } from "./cupTime.ts";

test("entries lock Sunday at 5 pm Pacific, in winter, in summer and when the clocks change", () => {
  const at = (now) => nextLock(new Date(now)).toISOString();
  assert.equal(at("2026-12-31T20:00:00-08:00"), "2027-01-04T01:00:00.000Z");
  assert.equal(at("2027-01-03T16:59:00-08:00"), "2027-01-04T01:00:00.000Z");
  assert.equal(at("2027-01-03T17:00:00-08:00"), "2027-01-11T01:00:00.000Z");
  assert.equal(at("2027-07-01T12:00:00-07:00"), "2027-07-05T00:00:00.000Z");
  assert.equal(at("2027-03-10T12:00:00-08:00"), "2027-03-15T00:00:00.000Z"); // daylight time starts that Sunday
  assert.equal(at("2027-11-03T12:00:00-07:00"), "2027-11-08T01:00:00.000Z"); // and ends that Sunday
});
test("everyone reads it on their own clock", () => {
  const lock = "2027-01-04T01:00:00Z", when = (zone) => lockWords(lock, zone).when;
  assert.equal(when("America/Los_Angeles"), "Sunday at 5 pm Pacific");
  assert.equal(when("America/Chicago"), "Sunday at 7 pm your time");
  assert.equal(when("Europe/London"), "Monday at 1 am your time");
  assert.equal(when("Asia/Kolkata"), "Monday at 6:30 am your time");
});
