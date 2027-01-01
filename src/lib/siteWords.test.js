import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// Some search engines and link previews only read index.html, so it can't fall behind the page itself.
test("index.html and the home page describe the game in the same words", () => {
  const html = read("index.html"), page = read("src/pages/Index.tsx").match(/<PageMeta plainTitle title="([^"]+)" path="\/" description="([^"]+)"/);
  assert.ok(page);
  assert.equal(html.match(/<title>([^<]+)<\/title>/)[1], page[1]);
  for (const tag of ['name="description"', 'property="og:description"', 'name="twitter:description"']) assert.ok(html.includes(`<meta ${tag} content="${page[2]}"`), tag);
});

test("the sitemap lists the rules page", () => {
  assert.ok(read("public/sitemap.xml").includes("<loc>https://spiderleague.app/rules</loc>"));
  assert.ok(read("scripts/sitemap.mjs").includes('"/rules"'));
});
