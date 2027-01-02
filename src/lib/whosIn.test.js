import test from "node:test";
import assert from "node:assert/strict";
import { standIns, whosIn } from "./whosIn.ts";

const field = (fresh, older) => [...Array(fresh).fill({ is_veteran: false }), ...Array(older).fill({ is_veteran: true })];

test("the count says how many were caught this week", () => {
  assert.equal(whosIn(field(3, 9)), "12 spiders are in: 3 caught this week and 9 older.");
  assert.equal(whosIn(field(1, 1)), "2 spiders are in: 1 caught this week and 1 older.");
  assert.equal(whosIn(field(4, 0)), "4 spiders are in so far.");
  assert.equal(whosIn(field(0, 9)), "9 spiders are in, all older ones.");
});

test("older spiders are explained only when there are some", () => {
  assert.equal(standIns(field(5, 0), "85%"), "");
  assert.match(standIns(field(3, 9), "85%"), /^The older ones are .* at 85% strength\.$/);
  assert.match(standIns(field(3, 1), "85%"), /^The older one is standing in for a player /);
});
