import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(f, "utf8");

test("every page of the demo shows the way out and the way to an account", () => {
  assert.match(read("src/components/Layout.tsx"), /<DemoBar \/>/);
  const bar = read("src/components/demo/DemoBar.tsx");
  assert.match(bar, /sticky/);
  assert.match(bar, /<ExitDemoButton /);
  assert.match(bar, /<CreateAccountButton /);
});

test("demo spiders are left out of the Cup, so the demo never says they're in it", () => {
  assert.match(read("supabase/functions/weekly-tournament/pipeline.ts"), /all\.filter\(\(p\) => !p\.is_demo && /);
  assert.match(read("src/components/week/ThisWeekCard.tsx"), /isDemo \? "Your demo lineup" : "You're in this week's Cup"/);
  assert.match(read("src/pages/SpiderCollection.tsx"), /!isDemo && tw\.entryIds\.includes/);
});
