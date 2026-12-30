import test from "node:test";
import assert from "node:assert/strict";
import { sourceOf } from "./trafficSource.ts";

const SITE = "https://spiderleague.app";
const from = (referrer, path = "/") => sourceOf(SITE + path, referrer, SITE).source;

test("visits are credited to the place that sent them", () => {
  assert.equal(from("https://www.google.com/"), "google");
  assert.equal(from("https://gemini.google.com/app"), "gemini");
  assert.equal(from("https://chatgpt.com/"), "chatgpt");
  assert.equal(from("android-app://com.reddit.frontpage/"), "reddit");
  assert.equal(from("https://old.reddit.com/r/spiders"), "reddit");
  assert.equal(from("https://bugguide.net/node/1"), "bugguide.net");
  assert.equal(from(""), "direct");
});

test("tagged links win, and ChatGPT's own tag is recognized", () => {
  assert.equal(from("https://www.google.com/", "/species?utm_source=chatgpt.com"), "chatgpt");
  assert.deepEqual(sourceOf(`${SITE}/?utm_source=TikTok&utm_medium=social&utm_campaign=Name-That-Spider`, "", SITE), { source: "tiktok", medium: "social", campaign: "name-that-spider" });
});

test("moving around the site or signing in with Google isn't a new source", () => {
  assert.equal(from("https://spiderleague.app/species"), "direct");
  assert.equal(from("https://accounts.google.com/"), "direct");
});
