import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((f) => f.isDirectory() ? files(`${dir}/${f.name}`) : /\.tsx?$/.test(f.name) ? [`${dir}/${f.name}`] : []);

test("logging out never reaches past the device it happened on", () => {
  const calls = files("src").flatMap((f) => [...readFileSync(f, "utf8").matchAll(/\.signOut\(([^)]*)\)/g)].map((m) => [f, m[1]]));
  assert.ok(calls.length, "nothing logs anyone out any more");
  for (const [f, how] of calls) assert.match(how, /scope: "local"/, `${f} would log them out everywhere`);
});
