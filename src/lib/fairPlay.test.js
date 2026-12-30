import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const files = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : []; });
const read = (p) => readFileSync(p, "utf8");

test("the browser never creates a spider or counts its own rewards", () => {
  for (const f of files("src")) {
    const code = read(f);
    assert.doesNotMatch(code, /from\(["']spiders["']\)\s*\.(insert|upsert|delete)\(/, f);
    assert.doesNotMatch(code, /from\(["']species_collected["']\)\s*\.(insert|upsert|update|delete)\(/, f);
    assert.doesNotMatch(code, /["'](claim_species_for_spider|increment_weekly_upload|award_badge_by_name|grant_referral_slot_bonus)["']/, f);
  }
});

test("saving a spider sends our answer's number, not its attributes", () => {
  const call = read("src/pages/SpiderUpload.tsx").match(/await addSpider\(\{[\s\S]*?\n {6}\}\);/)?.[0];
  assert.ok(call);
  assert.doesNotMatch(call, /hit_points|damage|speed|defense|venom|webcraft|power_score|rarity|attributes/);
});

test("the database only lets the server set attributes", () => {
  const sql = read("supabase/migrations/20261230181000_only_the_server_changes_results.sql");
  assert.match(sql, /REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public\.spiders FROM PUBLIC, anon, authenticated;/);
  assert.match(sql, /GRANT UPDATE \(share_image_url\) ON public\.spiders TO authenticated;/);
});
