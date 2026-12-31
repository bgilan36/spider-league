import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { commonKind } from "./identified.ts";

Deno.test("the everyday name, whichever way the species was saved", () => {
  for (const [saved, name] of [
    ["Argiope aurantia (Black and Yellow Garden Spider)", "Black and Yellow Garden Spider"],
    ["Theridiidae sp. (Cobweb Spider (species unconfirmed))", "Cobweb Spider"],
    ["Lycosidae family (Wolf Spider)", "Wolf Spider"],
    ["Araneidae sp. (Orbweavers)", "Orbweaver"],
    ["Sparassidae sp. (Huntsman spider)", "Huntsman Spider"],
    ["Araneidae sp. (Orb weaver)", "Orbweaver"],
    ["Common House Spider", "Common House Spider"],
  ]) assertEquals(commonKind(saved), name);
});
Deno.test("nothing at all while nobody knows what it is", () => {
  for (const saved of ["Unverified Spider", "Araneae sp. (Unidentified Spider)", "Unidentified Spider"]) assertEquals(commonKind(saved), "");
});
