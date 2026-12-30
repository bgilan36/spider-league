import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";

const app = fs.readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
const preview = fs.readFileSync(new URL("../components/week/LiveBracketPreview.tsx", import.meta.url), "utf8");
const thisWeek = fs.readFileSync(new URL("../components/week/ThisWeekCard.tsx", import.meta.url), "utf8");
const profileMenu = fs.readFileSync(new URL("../components/UserProfileMenu.tsx", import.meta.url), "utf8");
const home = fs.readFileSync(new URL("../pages/Index.tsx", import.meta.url), "utf8");
const layout = fs.readFileSync(new URL("../components/Layout.tsx", import.meta.url), "utf8");

test("full-bracket controls target the registered weekly route", () => {
  assert.match(app, /path="\/week\/:weekId"/);
  assert.doesNotMatch(preview, /to="\/cup"/);
  assert.doesNotMatch(thisWeek, /ctaTo:\s*"\/cup"/);
  assert.match(preview, /to=\{`\/week\/\$\{data\.week\.id\}`\}/);
});

test("signed-in Home uses the shared header instead of a second navigation header", () => {
  assert.doesNotMatch(home, /<header/);
  assert.equal((layout.match(/<GlobalHeader\s*\/>/g) ?? []).length, 1);
});

test("navigation avatar is fetched before the profile dialog opens", () => {
  // The profile loads with the header itself, and the picture in the button comes from it.
  assert.match(profileMenu, /= useMyProfile\(\);\s*const \[open/);
  assert.match(profileMenu, /<DialogTrigger asChild>\s*<Button[^>]*><PlayerAvatar id=\{user\.id\} url=\{data\?\.profile\.avatar_url\}/);
});
