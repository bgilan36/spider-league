import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { comparisonRow, inBackground, lookAt, photoBytes, placeOf, visionSettings, wake, type Look } from "./bioclip.ts";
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
const at = { url: "https://x.run.app", key: "k", leads: true };

Deno.test("the same spider under two Latin endings counts as a match", () => {
  const row = comparisonRow(verdict({}), ["a", "b"], 5000, seen, "us");
  assertEquals([row.same_species, row.same_genus, row.same_family], [true, true, true]);
});

Deno.test("only the ranks the player's answer reached are compared", () => {
  const family = comparisonRow(verdict({ level: "family", scientificName: "Salticidae sp." }), [], 1, seen, "us");
  assertEquals([family.same_species, family.same_genus, family.same_family], [null, null, true]);
  const none = comparisonRow(verdict({ outcome: "not_spider" }), [], 1, seen, "us");
  assertEquals([none.same_family, none.answer_name, none.picked], [null, null, "Anasaitis canosa"]);
});

Deno.test("where a photo was taken decides which list applies", () => {
  assertEquals(placeOf({ latitude: 51.5, longitude: -0.1 }), "elsewhere");
  assertEquals(placeOf({ latitude: 37.77, longitude: -122.4 }), "us");
  assertEquals([placeOf(null), placeOf({ latitude: 37 }), placeOf({ latitude: null, longitude: null })], ["unknown", "unknown", "unknown"]);
  assertEquals(comparisonRow(verdict({}), [], 1, seen, "elsewhere").same_family, false);
});

Deno.test("a sleeping, broken or missing server never throws", async () => {
  const real = globalThis.fetch;
  try {
    assertEquals(await visionSettings(db(null)), null);
    assertEquals(await visionSettings(db(null, { message: "nope" })), null);
    assertEquals(await visionSettings({ rpc: () => { throw new Error("gone"); } }), null);
    assertEquals(await visionSettings(db({ url: "https://x.run.app", key: "k" })), { ...at, leads: false });
    assertEquals(await visionSettings(db({ url: "https://x.run.app", key: "k", leads: true })), at);
    globalThis.fetch = () => Promise.reject(new Error("down"));
    const down = await lookAt(at, photo);
    assertEquals(!down.ok && down.error, "no answer");
    assertEquals(comparisonRow(verdict({}), [], 1, down, "us").bioclip_ok, false);
    globalThis.fetch = () => Promise.resolve(new Response("busy", { status: 429 }));
    const busy = await lookAt(at, photo);
    assertEquals(!busy.ok && busy.error, "HTTP 429");
    globalThis.fetch = () => Promise.resolve(Response.json({ us: { species: [] } }));
    assertEquals((await lookAt(at, photo)).ok, false);
    const sent: any[] = [];
    globalThis.fetch = ((u: string, o: any) => { sent.push({ u, o }); return Promise.resolve(Response.json(look)); }) as any;
    assertEquals((await lookAt(at, photo)).ok, true);
    assertEquals([sent[0].u, sent[0].o.headers["x-spider-key"], [...sent[0].o.body]], ["https://x.run.app/identify", "k", [97, 98, 99]]);
    await wake(at);
    assertEquals([sent[1].u, sent[1].o.headers], ["https://x.run.app", undefined]); // Waking it needs no key.
  } finally { globalThis.fetch = real; }
  inBackground(Promise.reject(new Error("ignored")));
  assertEquals([...photoBytes(photo)], [97, 98, 99]);
});
