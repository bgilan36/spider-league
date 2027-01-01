import test from "node:test";
import assert from "node:assert/strict";
import { cardFor, daysToLock, inSentence, kindOf, spiderLink, wordsFor } from "./share/moments.ts";

const ME = "11111111-2222-4333-8444-555555555555";
const spider = (over = {}) => ({ id: "abcdef12-0000-4000-8000-000000000001", nickname: "Marlowe", species: "Phidippus audax (Bold Jumping Spider)", image_url: "x.jpg", power_score: 302, rarity: "UNCOMMON", hit_points: 52, damage: 45, speed: 64, defense: 47, venom: 16, webcraft: 78, ...over });
const other = (over = {}) => spider({ id: "99999999-0000-4000-8000-000000000002", nickname: "Pumpkin", power_score: 310, ...over });
const LOCK = "2027-01-04T01:00:00Z"; // Sunday Jan 3, 5 pm Pacific
const fighter = (s, mine) => ({ id: s.id, name: s.nickname, image_url: s.image_url, power: s.power_score, mine });
const result = { cupId: "2026-W52", winnerSpiderId: spider().id, winnerOwnerId: ME, winnerParticipantId: null, week: { starts_at: "2026-12-21T08:00:00Z", display_name: null } };

const EVERY = {
  first: { kind: "catch", spider: spider(), first: true, inCup: true },
  newKind: { kind: "catch", spider: spider(), kinds: 12, inCup: true },
  again: { kind: "catch", spider: spider() },
  unknown: { kind: "catch", spider: spider({ species: "Unidentified Spider" }), kinds: 4 },
  mine: { kind: "spider", spider: spider(), mine: true, wins: 5 },
  theirs: { kind: "spider", spider: other(), mine: false },
  titled: { kind: "spider", spider: spider(), mine: true, titles: [result], titleWeek: "Dec 21–27" },
  spar: { kind: "spar", mine: spider(), foe: other(), rounds: 6, hpLeft: 40, hpMax: 104, gains: [["Speed", 1]] },
  close: { kind: "spar", mine: spider(), foe: other(), rounds: 9, hpLeft: 4, hpMax: 104 },
  upset: { kind: "spar", mine: spider(), foe: other({ power_score: 340 }), rounds: 9, hpLeft: 30, hpMax: 104 },
  lineup: { kind: "lineup", spiders: [spider(), other(), other({ nickname: "Fang" })], cupId: "2026-W53", locksAt: LOCK },
  match: { kind: "match", matchId: "deadbeef-0000", cupId: "2026-W52", week: "Dec 21–27", stage: "Final Four", winner: fighter(spider(), true), loser: fighter(other(), false), score: [2, 1] },
  lost: { kind: "match", matchId: "deadbeef-0000", cupId: "2026-W52", week: "Dec 21–27", stage: "Final", winner: fighter(other(), false), loser: fighter(spider(), true), score: [1, 2] },
  champion: { kind: "champion", cupId: "2026-W52", week: "Dec 21–27", result, name: "Marlowe", species: spider().species, image_url: "x.jpg", power: 302, mine: true, recent: true },
  theirCup: { kind: "champion", cupId: "2026-W52", week: "Dec 21–27", result, name: "Pumpkin", species: spider().species, image_url: "x.jpg", power: 302, owner: "Sam", mine: false },
  dex: { kind: "dex", found: 12, total: 40, photos: [], latest: "Araneus gemmoides (Cat-faced Spider)" },
  rank: { kind: "rank", rank: 3, score: 5120, spiders: 63, top: { nickname: "Fang", image_url: "x.jpg", power_score: 410 } },
  invite: { kind: "invite", spiders: [spider()] },
  demo: { kind: "climb", spider: spider(), mine: false },
};
const NOW = new Date("2026-12-30T20:00:00Z");
const text = (k, over = {}) => wordsFor({ ...EVERY[k], ...over }, ME, NOW).text;

test("each moment says what happened", () => {
  assert.equal(text("demo"), "Marlowe, a bold jumping spider, won three in a row to take the Spider League Demo Cup. Can you? No account needed.");
  assert.equal(text("first"), "I found my first spider for Spider League. Meet Marlowe, a bold jumping spider. It's in this Sunday's Spider Cup.");
  assert.equal(text("newKind"), "New one for my collection: a bold jumping spider. Meet Marlowe, 302 Power. That's 12 different kinds so far. It's in this Sunday's Spider Cup.");
  assert.equal(text("again"), "Just found a bold jumping spider. Meet Marlowe, 302 Power.");
  assert.equal(text("mine"), "Meet Marlowe, my bold jumping spider. 302 Power and 5 wins.");
  assert.equal(text("theirs"), "Look at this bold jumping spider on Spider League. That's Pumpkin, 310 Power.");
  assert.equal(text("titled"), "Marlowe, my bold jumping spider, has won the Spider Cup.");
  assert.equal(text("spar"), "Marlowe just beat Pumpkin in 6 rounds. Got a spider that can take it?");
  assert.equal(text("close"), "Marlowe just beat Pumpkin with 4 HP left. Got a spider that can take it?");
  assert.equal(text("upset"), "Marlowe just beat Pumpkin, 302 Power against 340. Got a spider that can take it?");
  assert.equal(text("match"), "My spider Marlowe beat Pumpkin 2–1 in the Final Four of the Spider Cup.");
  assert.equal(text("lost"), "Marlowe went out to Pumpkin, 2–1, in the final of the Spider Cup. Watch how it happened.");
  assert.equal(text("champion"), "My spider Marlowe just won the Spider Cup.");
  assert.equal(text("champion", { recent: false }), "My spider Marlowe won the Spider Cup, Dec 21–27.");
  assert.equal(text("theirCup"), "Pumpkin, caught by Sam, won the Spider Cup, Dec 21–27. Watch how it got there.");
  assert.equal(text("dex"), "I've found 12 of the 40 common spiders of North America. The latest is a cat-faced spider.");
  assert.equal(text("rank"), "I'm number 3 on the Spider League leaderboard with 63 spiders. Fang is my strongest, at 410 Power.");
  assert.equal(text("invite"), "I'm finding real spiders on Spider League. Photograph one this week and it's in Sunday's Cup with mine.");
});

test("a spider nobody has named yet is never given a kind", () => {
  assert.equal(text("unknown"), "Just found a mystery spider. Meet Marlowe, 302 Power.");
  assert.equal(cardFor(EVERY.unknown, NOW).sub, "Still being identified");
  assert.equal(cardFor(EVERY.unknown, NOW).tag, "New catch");
});

test("the lineup changes with the week", () => {
  assert.match(text("lineup"), /^Marlowe, Pumpkin and Fang are in this Sunday's Spider Cup\. Find a spider by 5 pm Pacific on Sunday/);
  assert.match(wordsFor(EVERY.lineup, ME, new Date("2027-01-03T18:00:00Z")).text, /in tonight's Spider Cup/);
  assert.match(text("lineup", { spiders: [spider()], locked: true }), /^Marlowe is locked in/);
  assert.equal(daysToLock(LOCK, new Date("2027-01-03T20:00:00Z")), 0);
  assert.equal(cardFor(EVERY.lineup, NOW).tag, "Sunday, Jan 3");
});

test("names read naturally inside a sentence", () => {
  assert.equal(inSentence("Carolina Wolf Spider"), "Carolina wolf spider");
  assert.equal(kindOf("Araneidae sp. (Orbweavers)").name, "orbweaver");
  assert.equal(kindOf("Theridiidae sp. (Cobweb Spider (species unconfirmed))").name, "cobweb spider");
  assert.match(text("again", { spider: spider({ species: "Araneidae sp. (Orbweavers)" }) }), /found an orbweaver\./);
  assert.match(text("dex", { latest: "Araneidae sp. (Orbweavers)" }), /an orbweaver/);
  assert.match(text("rank", { rank: 1, spiders: 1 }), /I'm first on the Spider League leaderboard with one spider\./);
});

test("links open the thing being shared, and credit the sharer only for their own", () => {
  assert.equal(wordsFor(EVERY.mine, ME).url, "https://spiderleague.app/s/abcdef12");
  assert.equal(wordsFor(EVERY.theirs, ME).url, "https://spiderleague.app/spider/99999999");
  assert.equal(spiderLink(spider().id, true).length < 45, true);
  assert.equal(wordsFor(EVERY.match, ME).url, "https://spiderleague.app/cup/2026-W52?m=deadbeef");
  assert.equal(wordsFor(EVERY.rank, ME).url, `https://spiderleague.app/?ref=${ME}`);
  assert.equal(wordsFor(EVERY.invite, ME).url, `https://spiderleague.app/?ref=${ME}`);
  assert.equal(wordsFor(EVERY.dex, null).url, "https://spiderleague.app/");
});

test("only a verified Cup result puts the crown on a card", () => {
  for (const [name, moment] of Object.entries(EVERY)) assert.equal(!!cardFor(moment, NOW).crown, ["titled", "champion", "theirCup"].includes(name), name);
  assert.equal(cardFor({ ...EVERY.champion, result: null }, NOW).crown, undefined);
  assert.equal(cardFor({ ...EVERY.rank, rank: 1 }, NOW).crown, undefined);
});

test("no share has emoji, promises, a place or loose ends", () => {
  for (const [name, moment] of Object.entries(EVERY)) {
    const w = wordsFor(moment, ME, NOW), c = cardFor(moment, NOW);
    for (const line of [w.title, w.text, c.headline, c.sub, c.line, c.tag, c.foot].filter(Boolean)) {
      assert.doesNotMatch(line, /\p{Extended_Pictographic}|undefined|null|NaN| {2}|reward|latitude|found (in|near|at) /iu, `${name}: ${line}`);
    }
    assert.ok(w.text.length <= 200, `${name} is ${w.text.length} characters`);
    assert.match(w.text, /[.?!]$/);
    assert.match(w.url, /^https:\/\/spiderleague\.app\//);
    assert.match(w.file, /^[a-z0-9-]+$/);
  }
});
