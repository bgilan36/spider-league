import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { speciesPath, speciesSlug } from "./speciesUrl.ts";

test("addresses read like the spider's name", () => {
  assert.equal(speciesPath("Jorō Spider"), "/species/joro-spider");
  assert.equal(speciesSlug("Hentz's Jumping Spider"), "hentzs-jumping-spider");
  assert.equal(speciesSlug("Bowl and Doily Spider"), "bowl-and-doily-spider");
});

test("every species has its own address, and the sitemap lists it on the address the site really uses", () => {
  const names = JSON.parse(readFileSync("scripts/species-names.json", "utf8")), sitemap = readFileSync("public/sitemap.xml", "utf8");
  assert.equal(new Set(names.map(speciesSlug)).size, names.length);
  for (const n of names) assert.ok(sitemap.includes(`<loc>https://spiderleague.app${speciesPath(n)}</loc>`), n);
  assert.doesNotMatch(sitemap, /www\.spiderleague|\/auth|\/upload|\/leaderboard/);
  assert.match(readFileSync("public/robots.txt", "utf8"), /Sitemap: https:\/\/spiderleague\.app\/sitemap\.xml/);
});

test("no page claims to be the home page before it has loaded", () => {
  const html = readFileSync("index.html", "utf8");
  assert.doesNotMatch(html, /rel="canonical"|og:url|www\.spiderleague\.app/);
  assert.ok(existsSync("public/llms.txt"));
});
