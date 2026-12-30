import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { cleanPlace, FIND_HOURS, KINDS, settle, speciesEntry, statsFor, type Find } from "./catches.ts";
import { ATTRIBUTE_KEYS } from "./spider-attributes.ts";

const orb = { species: "Araneus diadematus (Garden Orb Weaver)", attributes: statsFor("Araneus diadematus (Garden Orb Weaver)", "photo") };
const wolf = { species: "Hogna sp. (Wolf Spider)", attributes: statsFor("Hogna sp. (Wolf Spider)", "photo") };
const find = (over: Partial<Find> = {}): Find => ({ id: "f", seed: "s", status: "identified", choices: [orb, wolf], created_at: new Date().toISOString(), spider_id: null, ...over });

Deno.test("a player gets exactly the answer we gave, whichever one they agree with", () => {
  assertEquals(settle(find(), { choice: 0 }, "h"), orb);
  assertEquals(settle(find(), { choice: 1 }, "h"), wolf);
});

Deno.test("attributes and species sent by the browser are ignored", () => {
  const sneaky = { choice: 0, species: "Atrax robustus", attributes: { hit_points: 100 }, power_score: 600, kind: KINDS[0].label } as any;
  assertEquals(settle(find(), sneaky, "h"), orb);
});

Deno.test("only our own answers can be chosen", () => {
  for (const choice of [2, -1, 0.5, "0", null, undefined, "constructor"]) assert("error" in settle(find(), { choice }, "h"), String(choice));
  // Naming the kind by hand isn't a way around an answer we did give.
  assertEquals((settle(find(), { kind: KINDS[0].label }, "h") as any).code, "BAD_REQUEST");
});

Deno.test("a kind named by hand gets that family's attributes, worked out here", () => {
  const kind = KINDS.find((k) => k.label.startsWith("Lycosidae"))!;
  const out = settle(find({ status: "unclear", choices: [] }), { kind: kind.label, choice: 0 }, "hash") as any;
  assertEquals(out, { species: kind.label, attributes: statsFor(kind.label, "hash") });
  assert(ATTRIBUTE_KEYS.every((k) => out.attributes[k] >= 1 && out.attributes[k] <= 100));
  for (const bad of ["Latrodectus mactans (Black Widow)", "Atracidae sp. (Funnel-web)", "", undefined]) assert("error" in settle(find({ status: "unavailable" }), { kind: bad }, "h"), String(bad));
});

Deno.test("nothing is saved without a recent look at the photo", () => {
  assertEquals((settle(null, { choice: 0 }, "h") as any).code, "LOOK_AGAIN");
  assertEquals((settle(find({ created_at: new Date(Date.now() - (FIND_HOURS + 1) * 3600_000).toISOString() }), { choice: 0 }, "h") as any).code, "LOOK_AGAIN");
});

Deno.test("a place is kept whole or not at all", () => {
  assertEquals(cleanPlace({ latitude: 37.77, longitude: -122.44, name: " San Francisco ", accuracy: 1000 }), { latitude: 37.77, longitude: -122.44, name: "San Francisco", accuracy: 1000 });
  assertEquals(cleanPlace({ latitude: 37.77, longitude: null, name: "SF", accuracy: 5 }), { latitude: null, longitude: null, name: "SF", accuracy: null });
  assertEquals(cleanPlace({ latitude: 999, longitude: 0, name: 7 }), { latitude: null, longitude: null, name: null, accuracy: null });
  assertEquals(cleanPlace(undefined), { latitude: null, longitude: null, name: null, accuracy: null });
});

Deno.test("species are filed the way the field guide files them", () => {
  assertEquals(speciesEntry("Dysdera crocata (Woodlouse Hunter)"), { slug: "woodlouse_hunter", name: "Woodlouse Hunter" });
  assertEquals(speciesEntry("Xyzus novus (Made-up Spider)"), { slug: "xyzus_novus_(made-up_spider)", name: "Made-up Spider" });
});
