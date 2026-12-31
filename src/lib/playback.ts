/**
 * Where a Cup's playback has got to. Each round takes two steps: it's played, then its results stay up for a moment.
 * `known` is the last round whose spiders can be named, so nobody sees who got through before it happens.
 */
export function playbackAt(step: number, totalRounds: number) {
  const revealed = Math.min(totalRounds, Math.ceil(step / 2));
  return {
    /** Rounds whose results are out. */
    revealed,
    known: revealed + 1,
    /** The round to look at. */
    current: Math.min(totalRounds, Math.floor(step / 2) + 1),
    /** Waiting on this round's results. */
    waiting: step < totalRounds * 2 && step % 2 === 0,
    playing: step < totalRounds * 2,
  };
}
