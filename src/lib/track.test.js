import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

test("the database accepts every event the app counts", () => {
  const names = (text) => [...text.matchAll(/["']([a-z_]+)["']/g)].map((m) => m[1]).sort();
  const app = names(readFileSync("src/lib/track.ts", "utf8").match(/export type AppEvent =([\s\S]*?);/)[1]);
  const newest = readdirSync("supabase/migrations").sort().map((f) => readFileSync(`supabase/migrations/${f}`, "utf8")).filter((s) => s.includes("ADD CONSTRAINT app_events_event_check")).pop();
  assert.deepEqual(names(newest.match(/ADD CONSTRAINT app_events_event_check CHECK \(event IN \(([\s\S]*?)\)\)/)[1]), app);
});
