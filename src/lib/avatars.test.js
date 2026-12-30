import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AVATARS } from "./avatars.ts";

test("the database gives out the same spiders, in the same order, as the app", () => {
  const sql = readFileSync("supabase/migrations/20261230220000_everyone_has_a_spider_picture.sql", "utf8");
  const names = [...sql.match(/ARRAY\[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual(names, AVATARS.map((a) => a.id));
});
