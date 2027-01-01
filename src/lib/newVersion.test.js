import test from "node:test";
import assert from "node:assert/strict";
import { mainFile, whenToUpdate } from "./newVersion.ts";

const at = (o) => whenToUpdate({ mine: "/assets/index-old.js", live: "/assets/index-new.js", tried: null, path: "/", busy: false, ...o });

test("finds the main file in the page", () => {
  assert.equal(mainFile('<script type="module" crossorigin src="/assets/index-Dm6I_09R.js"></script>'), "/assets/index-Dm6I_09R.js");
  assert.equal(mainFile('<script type="module" src="/src/main.tsx"></script>'), null);
  assert.equal(mainFile("<h1>502 Bad Gateway</h1>"), null);
});

test("a tab catches up as soon as they're back, unless they're in the middle of something", () => {
  assert.equal(at({}), "now");
  assert.equal(at({ path: "/spiders/1" }), "now");
  assert.equal(at({ busy: true }), "next page");
  for (const path of ["/upload", "/climb", "/climb/", "/identify", "/auth", "/reset-password", "/delete-account"]) assert.equal(at({ path }), "next page");
});

test("nothing happens on the current version, when the answer is unclear, or after one try", () => {
  assert.equal(at({ live: "/assets/index-old.js" }), "no");
  assert.equal(at({ live: null }), "no");
  assert.equal(at({ mine: null }), "no");
  assert.equal(at({ tried: "/assets/index-new.js" }), "no");
});
