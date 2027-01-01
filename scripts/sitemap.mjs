// Writes public/sitemap.xml. Run `npm run sitemap` after adding a species to the guide or when new Cups should be listed.
import { readFileSync, writeFileSync } from "node:fs";
import { SITE } from "../src/lib/site.ts";
import { speciesPath } from "../src/lib/spiderDex/speciesUrl.ts";

const names = JSON.parse(readFileSync(new URL("./species-names.json", import.meta.url), "utf8"));
const cups = JSON.parse(readFileSync(new URL("./cups.json", import.meta.url), "utf8"));
const today = new Date().toISOString().slice(0, 10);
const pages = ["/", "/climb", "/identify", "/species", "/rules", "/privacy", ...names.map(speciesPath), ...cups.map((id) => `/cup/${id}`)];
writeFileSync(new URL("../public/sitemap.xml", import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${SITE}${p}</loc><lastmod>${today}</lastmod></url>`).join("\n")}
</urlset>
`);
console.log(`${pages.length} pages listed`);
