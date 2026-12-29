import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { comparisonRow, inBackground, lookQuietly, outsideUS, photoBytes, type Look } from "./quiet-look.ts";
import type { Verdict } from "./species-identification.ts";

const verdict = (over: Partial<Verdict>): Verdict => ({
  outcome: "identified", level: "species", scientificName: "Anasaitis canosus", commonName: "Twinflagged jumper", family: "Salticidae",
  confidence: 88, agreement: "both", candidates: [], observedFeatures: "", imageQuality: "clear", ...over,
});
const view = (name: string, family: string) => ({ species: [{ name, family, common: "", p: 0.9 }], genus: { name: name.split(" ")[0], p: 0.95 }, family: { name: family, p: 0.99 } });
const look: Look = { spider: 0.99, nearest_other: null, us: view("Anasaitis canosa", "Salticidae"), world: view("Hogna radiata", "Lycosidae"), ms: 900, first: false };
const seen = { ok: true as const, look, ms: 1200 };
const db = (data: unknown, error: unknown = null) => ({ rpc: () => ({ maybeSingle: () => Promise.resolve({ data, error }) }) });
const photo = `data:image/jpeg;base64,${btoa("abc")}`;

Deno.test("the same spider under two Latin endings counts as a match", () => {
  const row = comparisonRow(verdict({}), ["a", "b"], 5000, seen, false);
  assertEquals([row.same_species, row.same_genus, row.same_family], [true, true, true]);
});

Deno.test("only the ranks the player's answer reached are compared", () => {
  const family = comparisonRow(verdict({ level: "family", scientificName: "Salticidae sp." }), [], 1, seen, false);
  assertEquals([family.same_species, family.same_genus, family.same_family], [null, null, true]);
  const none = comparisonRow(verdict({ outcome: "not_spider" }), [], 1, seen, false);
  assertEquals([none.same_family, none.answer_name, none.picked], [null, null, "Anasaitis canosa"]);
});

Deno.test("a photo taken abroad uses the worldwide list", () => {
  assertEquals(outsideUS({ latitude: 51.5, longitude: -0.1 }), true);
  assertEquals(outsideUS({ latitude: 37.77, longitude: -122.4 }), false);
  assertEquals(outsideUS(null), false);
  assertEquals(comparisonRow(verdict({}), [], 1, seen, true).same_family, false);
});

Deno.test("a sleeping, broken or missing server never throws", async () => {
  const real = globalThis.fetch;
  try {
    assertEquals(await lookQuietly(db(null), photo), null);
    assertEquals((await lookQuietly(db(null, { message: "nope" }), photo) as any).ok, false);
    globalThis.fetch = () => Promise.reject(new Error("down"));
    const down = await lookQuietly(db({ url: "https://x.run.app", key: "k" }), photo);
    assertEquals(down && !down.ok && down.error, "no answer");
    assertEquals(comparisonRow(verdict({}), [], 1, down!, false).bioclip_ok, false);
    globalThis.fetch = () => Promise.resolve(new Response("busy", { status: 503 }));
    const busy = await lookQuietly(db({ url: "https://x.run.app", key: "k" }), photo);
    assertEquals(busy && !busy.ok && busy.error, "HTTP 503");
    let sent: any;
    globalThis.fetch = ((u: string, o: any) => { sent = { u, o }; return Promise.resolve(Response.json(look)); }) as any;
    assertEquals((await lookQuietly(db({ url: "https://x.run.app", key: "k" }), photo))?.ok, true);
    assertEquals([sent.u, sent.o.headers["x-spider-key"], [...sent.o.body]], ["https://x.run.app/identify", "k", [97, 98, 99]]);
  } finally { globalThis.fetch = real; }
  inBackground(Promise.reject(new Error("ignored")));
  assertEquals([...photoBytes(photo)], [97, 98, 99]);
});
