import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { cupMonday, cupResult, isCupWinner, isFinalCup, trophyResult } from "../../supabase/functions/_shared/cup-award.ts";

const X = { id: "px", spider_id: "spider-x", owner_id: "user-x", owner_name: "Sam", name: "Fang", power: 280 };
const Y = { id: "py", spider_id: "spider-y", owner_id: "user-y", owner_name: "Sam", name: "Fang", power: 410 };
const week = (over = {}) => ({ id: "2026-W52", status: "published", is_test: false, published_at: "2026-12-28T01:02:04Z", no_cup_reason: null, champion_spider_id: "spider-x", starts_at: "2026-12-21T08:00:00Z", display_name: null, ...over });
const bracket = (over = {}) => ({ id: "b52", type: "global", week_id: "2026-W52", participants: [X, Y], champion_participant_id: "px", ...over });
const award = (w, b, p, cupId = w?.id) => isCupWinner(cupResult(w, b), { cupId, participantId: p.id });

test("a live Cup crowns nobody, whoever leads", () => {
  for (const status of ["open", "locked", "simulated"]) {
    assert.equal(cupResult(week({ status, published_at: null }), bracket()), null);
    assert.equal(award(week({ status }), bracket(), Y), false);
  }
  assert.equal(isFinalCup(week({ status: "open", champion_spider_id: null })), false);
});

test("a passed deadline alone isn't a result", () => {
  assert.equal(cupResult(week({ status: "locked", locks_at: "2020-01-01T00:00:00Z", published_at: null }), bracket()), null);
});

test("a final Cup crowns the recorded winner only, even when another spider has more Power", () => {
  assert.equal(award(week(), bracket(), X), true);
  assert.equal(award(week(), bracket(), Y), false);
  assert.equal(cupResult(week(), bracket()).winnerOwnerId, "user-x");
});

test("sharing a name with the winner earns nothing", () => {
  assert.equal(X.name, Y.name);
  const r = cupResult(week(), bracket());
  assert.equal(isCupWinner(r, { cupId: "2026-W52", spiderId: "spider-y" }), false);
  assert.equal(isCupWinner(r, { cupId: "2026-W52", ownerId: "user-y" }), false);
  assert.equal(isCupWinner(r, { cupId: "2026-W52", ownerId: "user-x" }), true);
});

test("a row with no id never matches", () => {
  const r = cupResult(week(), bracket());
  assert.equal(isCupWinner(r, { cupId: "2026-W52" }), false);
  assert.equal(isCupWinner(r, { cupId: null, spiderId: "spider-x" }), false);
  assert.equal(isCupWinner(null, { cupId: "2026-W52", spiderId: "spider-x" }), false);
});

test("the crown stays with its own Cup: not the next week, another season or a pod bracket", () => {
  const r = cupResult(week(), bracket());
  for (const other of ["2026-W53", "2025-W52", "2027-W52", "current-week"]) assert.equal(isCupWinner(r, { cupId: other, spiderId: "spider-x" }), false);
  assert.equal(cupResult(week({ id: "2026-W53", status: "open", champion_spider_id: null }), bracket()), null);
  assert.equal(cupResult(week({ id: "2025-W52" }), bracket()), null, "bracket from another season");
  assert.equal(cupResult(week(), bracket({ type: "pod" })), null);
});

test("switching from a final Cup to a live one and back never carries the crown over", () => {
  const a = [week(), bracket()], b = [week({ id: "2026-W53", status: "open", champion_spider_id: null, published_at: null }), null];
  assert.equal(award(...a, X), true);
  // What a screen briefly holds mid-switch: B is on screen, A's answer is still in memory.
  assert.equal(isCupWinner(cupResult(...a), { cupId: "2026-W53", participantId: "px" }), false);
  assert.equal(award(...b, X), false);
  assert.equal(award(...a, X), true);
});

test("missing, failed, tied, cancelled and test results crown nobody", () => {
  for (const [w, b] of [
    [undefined, undefined], [null, bracket()], [week(), null], [week(), undefined], [week(), bracket({ participants: null })],
    [week(), bracket({ champion_participant_id: null })],
    [week({ champion_spider_id: null }), bracket()],
    [week({ no_cup_reason: "Not enough spiders" }), bracket()],
    [week({ is_test: true }), bracket()],
    [week({ is_test: undefined }), bracket()],
    [week({ published_at: null }), bracket()],
  ]) assert.equal(cupResult(w, b), null);
});

test("a wild challenger's win is shown without the award", () => {
  const wild = { id: "pw", spider_id: null, owner_id: null, name: "Wild Orb Weaver", is_wild: true };
  assert.equal(cupResult(week({ champion_spider_id: null }), bracket({ participants: [wild, X], champion_participant_id: "pw" })), null);
});

test("if the week and the bracket name different winners, nobody is crowned until they agree", () => {
  assert.equal(cupResult(week({ champion_spider_id: "spider-y" }), bracket()), null);
});

test("an official correction moves the crown from X to Y", () => {
  const w = week({ champion_spider_id: "spider-y" }), b = bracket({ champion_participant_id: "py" });
  assert.equal(award(w, b, X), false);
  assert.equal(award(w, b, Y), true);
  const old = { kind: "global_cup", week_id: "2026-W52", spider_id: "spider-x", user_id: "user-x" };
  assert.ok(trophyResult(old, week()));
  assert.equal(trophyResult(old, w), null, "the old trophy no longer counts");
  assert.ok(trophyResult({ ...old, spider_id: "spider-y", user_id: "user-y" }, w));
});

test("only a Spider Cup trophy from its own finished week counts", () => {
  const t = { kind: "global_cup", week_id: "2026-W52", spider_id: "spider-x", user_id: "user-x" };
  assert.equal(trophyResult(t, week()).winnerOwnerId, "user-x");
  assert.equal(trophyResult({ ...t, kind: "pod_champion" }, week()), null);
  assert.equal(trophyResult(t, week({ id: "2026-W51" })), null);
  assert.equal(trophyResult(t, week({ status: "locked" })), null);
  assert.equal(trophyResult(t, null), null);
});

/* ---- Guards on the source: gold artwork stays behind the rule, and the old identity stays gone. ---- */
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(join(dir, e.name)) : /\.(tsx?|js|css)$/.test(e.name) && !e.name.includes(".test.") ? [join(dir, e.name)] : []);
const src = files("src").map((f) => [f.replaceAll("\\", "/"), readFileSync(f, "utf8")]);

test("only the brand component and the Cup share card can draw the champion artwork", () => {
  const users = src.filter(([, s]) => /artUrl\("champion"|spider-league\/champion/.test(s)).map(([f]) => f);
  assert.deepEqual(users.sort(), ["src/components/brand/CupAward.tsx", "src/lib/share/canvas.ts"]);
});

test("the demo's gold logo always says DEMO, and only the demo's win screen uses it", () => {
  const art = readFileSync("public/brand/spider-league/demo/champion-dark.svg", "utf8");
  assert.ok(art.includes('aria-label="Spider League Demo Champion"'));
  assert.deepEqual(src.filter(([, s]) => s.includes("spider-league/demo/")).map(([f]) => f), ["src/components/climb/DemoChampion.tsx"]);
  assert.deepEqual(src.filter(([, s]) => /import DemoChampion/.test(s)).map(([f]) => f), ["src/components/climb/ClimbGame.tsx"]);
});

test("every champion image the components name exists, for dark and light", () => {
  const names = [...readFileSync("src/components/brand/CupAward.tsx", "utf8").matchAll(/artUrl\("champion", "(\w+)"/g)].map((m) => m[1]);
  assert.ok(names.includes("lockup"));
  for (const n of [...names, "wordmark"]) for (const s of ["dark", "light"]) assert.ok(existsSync(`public/brand/spider-league/champion/${n}-${s}.svg`), `${n}-${s}`);
});

test("the old logos aren't referenced anywhere", () => {
  const pages = [["index.html", readFileSync("index.html", "utf8")], ["public/manifest.json", readFileSync("public/manifest.json", "utf8")]];
  const stale = [...src, ...pages].filter(([, s]) => /12c04e49-|72396214-|share-mark\.png|spider-league-logo|gpt-engineer-file-uploads|spider-league-og\.png|"\/favicon\.png"/.test(s)).map(([f]) => f);
  assert.deepEqual(stale, []);
});

test("every icon and image the page head and manifest name exists", () => {
  const html = readFileSync("index.html", "utf8"), manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));
  const paths = [...html.matchAll(/\/brand\/spider-league\/[\w./-]+/g)].map((m) => m[0]).concat(manifest.icons.map((i) => i.src));
  assert.ok(paths.length >= 8);
  for (const p of paths) assert.ok(existsSync(join("public", p)), p);
});

test("the full gold logo only appears with a verified, already watched result", () => {
  const logo = readFileSync("src/components/brand/CupAward.tsx", "utf8").match(/export function CupLogo[\s\S]*?\n}/)[0];
  assert.match(logo, /if \(!result\) return null;/);
  const past = readFileSync("src/components/week/PastChampions.tsx", "utf8");
  assert.match(past, /const unseen = !!latest && \(hideWinnerOf === "latest" \|\| latest\.week\.id === hideWinnerOf\);/);
  // Nothing about the winner is drawn until we know whether they've watched it.
  assert.match(past, /if \(!data \|\| wait\) return <Waiting \/>;/);
  assert.match(past, /latest && !unseen \? cupResult\(latest\.week, latest\.bracket\) : null/);
  // Folded in or listed, the earlier Cups never include the one still under wraps.
  assert.match(past, /const led = unseen \|\| !!champion;\s*const earlier = led \? rows\.slice\(1\) : rows;/);
  assert.match(past, /\{champion && <ReigningChampion/);
});
