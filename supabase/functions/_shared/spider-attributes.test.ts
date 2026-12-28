import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ATTRIBUTE_KEYS, baseAttributes, buildAttributes, FAMILY_TRAITS, GENUS_TRAITS, INDIVIDUAL_VARIATION, powerOf, resolveTraits } from "./spider-attributes.ts";
import { SPECIES_TRAITS } from "./species-traits.ts";

const base = (label: string, fam?: string) => baseAttributes(resolveTraits(label, fam).traits);

Deno.test("attributes follow the animal", () => {
  const widow = base("Latrodectus mactans"), jumper = base("Phidippus audax"), orb = base("Araneus diadematus"), tarantula = base("Aphonopelma chalcodes"), cellar = base("Pholcus phalangioides"), wolf = base("Hogna carolinensis");
  assert(widow.venom >= 90 && Math.max(jumper.venom, orb.venom, tarantula.venom, wolf.venom) <= 40);
  assert(jumper.speed > orb.speed + 40);
  assert(orb.webcraft > jumper.webcraft + 50);
  assert(tarantula.hit_points > orb.hit_points + 25 && tarantula.damage > jumper.damage);
  assert(tarantula.defense > cellar.defense + 30);
  assertEquals(base("Hyptiotes cavatus").venom, 1); // this family has no venom glands
});

Deno.test("the same photo always gives the same spider", () => {
  assertEquals(buildAttributes("Argiope aurantia (Garden)", "abc"), buildAttributes("Argiope aurantia (Garden)", "abc"));
  for (let i = 0; i < 200; i++) {
    const a = buildAttributes("Argiope aurantia", `p${i}`), b = base("Argiope aurantia");
    for (const k of ATTRIBUTE_KEYS) assert(Math.abs(a[k] - b[k]) <= INDIVIDUAL_VARIATION);
    assertEquals(a.power_score, powerOf(a));
  }
});

Deno.test("every known spider lands in range and near today's power levels", () => {
  for (const name of [...Object.keys(SPECIES_TRAITS), ...Object.keys(GENUS_TRAITS).map((g) => `${g} sp.`), ...Object.keys(FAMILY_TRAITS).map((f) => `${f} sp.`)]) {
    const a = base(name);
    for (const k of ATTRIBUTE_KEYS) assert(a[k] >= 1 && a[k] <= 100, `${name} ${k}`);
    assert(powerOf(a) >= 180 && powerOf(a) <= 480, `${name} ${powerOf(a)}`);
  }
});

Deno.test("labels resolve from exact species down to a plain name", () => {
  assertEquals(resolveTraits("Araneus diadematus (Garden Orb Weaver)").level, "species");
  assertEquals(resolveTraits("Steatoda sp. (False widow)").level, "genus");
  assertEquals(resolveTraits("Lycosidae family (Wolf Spider)").family, "Lycosidae");
  assertEquals(resolveTraits("Zygiella atrica", "Araneidae").family, "Araneidae");
  assertEquals(resolveTraits("black widow").genus, "Latrodectus");
  assertEquals(resolveTraits("false widow").genus, "Steatoda");
  assertEquals(resolveTraits("constructor toString").level, "unknown");
  assertEquals(resolveTraits("Great Old One").level, "unknown");
});
