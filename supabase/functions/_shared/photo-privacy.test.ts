import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { withoutHiddenDetails } from "./photo-privacy.ts";

const bytes = (...n: (number | string)[]) => new Uint8Array(n.flatMap((x) => typeof x === "string" ? [...x].map((c) => c.charCodeAt(0)) : [x]));
const seg = (mark: number, body: Uint8Array) => bytes(0xff, mark, (body.length + 2) >> 8, (body.length + 2) & 255, ...body);
/** Camera details with a way up and a pointer to a place. */
const camera = (up: number) => bytes("Exif", 0, 0, "MM", 0, 0x2a, 0, 0, 0, 8, 0, 2, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, up, 0, 0, 0x88, 0x25, 0, 4, 0, 0, 0, 1, 0, 0, 0, 38, 0, 0, 0, 0, "37.7694N 122.4469W");
const picture = [...seg(0xdb, bytes(1, 2, 3)), ...seg(0xda, bytes(1, 1)), 9, 0xff, 0, 8, 0xff, 0xd0, 7, 0xff, 0xd9];
const jpeg = (...details: Uint8Array[]) => bytes(0xff, 0xd8, ...details.flatMap((d) => [...d]), ...picture);
const says = (b: Uint8Array, t: string) => new TextDecoder("latin1").decode(b).includes(t);

Deno.test("the place goes and the picture data is untouched", () => {
  const out = withoutHiddenDetails(jpeg(seg(0xe0, bytes("JFIF")), seg(0xe1, camera(1)), seg(0xe2, bytes("ICC_PROFILE", 0, 1, 1)), seg(0xed, bytes("Photoshop 3.0 San Francisco"))))!;
  assert(!says(out, "122.4469") && !says(out, "San Francisco") && !says(out, "Exif"));
  assert(says(out, "JFIF") && says(out, "ICC_PROFILE"));
  assertEquals([...out.slice(-picture.length)], picture);
  assertEquals(withoutHiddenDetails(out), null);
});
Deno.test("a sideways photo stays the right way up", () => {
  const out = withoutHiddenDetails(jpeg(seg(0xe1, camera(6))))!;
  assert(says(out, "Exif") && !says(out, "122.4469"));
  assertEquals(out[2 + 10 + 19], 6);
  assertEquals(withoutHiddenDetails(out), null);
});
Deno.test("a second picture hidden after the first goes too", () => {
  const out = withoutHiddenDetails(bytes(...jpeg(), ...jpeg(seg(0xe1, camera(1)))))!;
  assertEquals(out.length, jpeg().length);
});
Deno.test("clean, broken and unknown files are left alone", () => {
  for (const b of [jpeg(), jpeg(seg(0xe1, camera(1))).slice(0, 40), bytes("GIF89a and then some more"), bytes(0xff, 0xd8)]) assertEquals(withoutHiddenDetails(b), null);
});
