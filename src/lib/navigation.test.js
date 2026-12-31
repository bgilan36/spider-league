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

test("every place that shows a player's picture falls back to their own spider", () => {
  const shown = ["../components/UserProfileMenu.tsx", "../components/GlobalChat.tsx", "../components/ProfileWall.tsx", "../components/UserSnapshotModal.tsx", "../components/home/LeaderboardPreview.tsx", "../components/NotificationsDropdown.tsx", "../components/profile/ProfileTab.tsx", "../pages/UserCollection.tsx"];
  for (const f of shown) {
    const s = fs.readFileSync(new URL(f, import.meta.url), "utf8");
    assert.match(s, /<PlayerAvatar /, f);
    assert.doesNotMatch(s, /AvatarFallback|src=\{[^}]*avatar_url/, f);
  }
});

test("old Leaderboard and Dex addresses still lead somewhere", () => {
  assert.match(app, /\["\/leaderboard",[^\]]*\]\.map\(\(path\) => <Route key=\{path\} path=\{path\} element=\{<Navigate to="\/" replace \/>\}/);
  assert.match(app, /path="\/dex" element=\{<Navigate to="\/species" replace \/>\}/);
});

test("Home waits for the player's own week, so the stock spider isn't shown and then swapped", () => {
  assert.match(thisWeek, /if \(!tw\.ready \|\| asking\) return <Loading/);
  assert.doesNotMatch(thisWeek.slice(0, thisWeek.indexOf("export default function")), /src=\{stage\}/);
});
