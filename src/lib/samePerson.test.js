import test from "node:test";
import assert from "node:assert/strict";
import { samePerson } from "./samePerson.ts";

const ana = { id: "1", email: "ana@example.com", updated_at: "2027-01-01T10:00:00Z", last_sign_in_at: "2027-01-01T10:00:00Z", user_metadata: { name: "Ana" }, identities: [{ id: "i", provider: "google", updated_at: "2027-01-01T10:00:00Z" }] };

test("a renewed login is the same person", () => {
  assert.ok(samePerson(ana, { ...structuredClone(ana), updated_at: "2027-01-01T11:00:00Z", last_sign_in_at: "2027-01-01T11:00:00Z", identities: [{ ...ana.identities[0], updated_at: "2027-01-01T11:00:00Z" }] }));
  assert.ok(samePerson(null, null));
});

test("someone else, a new email, a new name or another way to log in is a change", () => {
  for (const change of [{ id: "2" }, { email: "ana@other.com" }, { user_metadata: { name: "Annie" } }, { identities: [] }]) assert.ok(!samePerson(ana, { ...ana, ...change }));
  assert.ok(!samePerson(ana, null));
  assert.ok(!samePerson(null, ana));
});
