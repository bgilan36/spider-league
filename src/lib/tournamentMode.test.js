import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";

const config = fs.readFileSync(
  new URL("../../supabase/functions/_shared/tournament-config.ts", import.meta.url),
  "utf8",
);

test("gameplay focus disables pods and direct battles in shared tournament config", () => {
  assert.match(config, /PODS_ENABLED:\s*false/);
  assert.match(config, /DIRECT_BATTLES_ENABLED:\s*false/);
});