import assert from "node:assert/strict";
import test from "node:test";
import { mentionToken, mentionedIn, splitMentions } from "./mentions.ts";

test("a full name can be tagged and reads as a name", () => {
  assert.equal(mentionToken("Brian Gilan"), "Brian_Gilan");
  assert.equal(mentionToken("Seán O'Neil"), "Seán_O_Neil");
  const picked = new Map([["seán_o_neil", "u1"], ["larry", "u2"]]);
  assert.deepEqual(mentionedIn("Nice one @Seán_O_Neil, and @larry. @larry!", picked), ["u1", "u2"]);
  const names = new Map([["seán_o_neil", "Seán O'Neil"]]);
  assert.deepEqual(splitMentions("Hi @Seán_O_Neil!", names), [{ text: "Hi " }, { text: "@Seán O'Neil", token: "seán_o_neil" }, { text: "!" }]);
});

test("a name we don't know still loses its underscores", () => {
  assert.deepEqual(splitMentions("@Brian_Gilan hello", new Map()), [{ text: "@Brian Gilan", token: "brian_gilan" }, { text: " hello" }]);
  assert.deepEqual(splitMentions("no tags", new Map()), [{ text: "no tags" }]);
});
