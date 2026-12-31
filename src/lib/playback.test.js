import assert from "node:assert/strict";
import test from "node:test";
import { playbackAt } from "./playback.ts";

test("a Cup never names a spider before the round that put it there", () => {
  const rounds = 4;
  for (let step = 0; step <= rounds * 2; step++) {
    const p = playbackAt(step, rounds);
    assert.equal(p.known, p.revealed + 1);
    assert.ok(p.revealed <= p.current, "the round on show is never behind the results");
  }
  assert.deepEqual(playbackAt(0, rounds), { revealed: 0, known: 1, current: 1, waiting: true, playing: true });
});

test("each round's results stay up before the next round takes over", () => {
  assert.deepEqual(playbackAt(1, 3), { revealed: 1, known: 2, current: 1, waiting: false, playing: true });
  assert.deepEqual(playbackAt(2, 3), { revealed: 1, known: 2, current: 2, waiting: true, playing: true });
});

test("it ends on the final, with everything out", () => {
  assert.deepEqual(playbackAt(6, 3), { revealed: 3, known: 4, current: 3, waiting: false, playing: false });
  assert.equal(playbackAt(2, 1).playing, false);
});
