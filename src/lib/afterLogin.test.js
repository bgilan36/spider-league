import assert from "node:assert/strict";
import test from "node:test";
import { isPlace, rememberPlace, takePlace } from "./afterLogin.ts";

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test("logging in goes back to the page that asked, once", () => {
  const s = store();
  rememberPlace("/spiders/abc?x=1", s, 0);
  assert.equal(takePlace(s, 1000), "/spiders/abc?x=1");
  assert.equal(takePlace(s, 1000), null);
});
test("a page from half an hour ago is forgotten", () => {
  const s = store();
  rememberPlace("/upload", s, 0);
  assert.equal(takePlace(s, 31 * 60_000), null);
});
test("only this site's own pages, and never a log-in page", () => {
  for (const ok of ["/upload", "/spiders/1", "/week/2026-W53"]) assert.ok(isPlace(ok), ok);
  for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "/", "", null, undefined, "/auth", "/auth?x", "/reset-password?t=1"]) assert.ok(!isPlace(bad), String(bad));
  const s = store();
  rememberPlace("/upload", s, 0); rememberPlace("//evil.com", s, 0);
  assert.equal(takePlace(s, 1), null);
});
