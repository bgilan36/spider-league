import test from "node:test";
import assert from "node:assert/strict";
import { payPalLink, tipAmount, venmoLinks } from "./tip.ts";

test("a tip can be typed the ways people type money", () => {
  assert.deepEqual(["5", " $10 ", "7.5", "1,000", "3."].map(tipAmount), ["5.00", "10.00", "7.50", "1000.00", "3.00"]);
  assert.deepEqual(["", "0", "0.50", "-5", "abc", "5.555", "99999", "1,0", "5 6"].map(tipAmount), Array(9).fill(null));
});
test("the links carry the amount and who it's for", () => {
  assert.deepEqual(venmoLinks("5.00"), {
    app: "venmo://paycharge?txn=pay&amount=5.00&note=Spider%20League%20tip&recipients=Brian-Gilan",
    web: "https://venmo.com/u/Brian-Gilan?txn=pay&amount=5.00&note=Spider%20League%20tip",
  });
  assert.equal(payPalLink("7.50", "someone"), "https://paypal.me/someone/7.50USD");
});
