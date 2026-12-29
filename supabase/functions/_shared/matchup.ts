/** How two spiders compare for a spar. Shared by the server and the screens that show it. */
import { SPARRING } from "./tournament-config.ts";

export type Difficulty = "easier" | "even" | "tougher";

export function difficultyOf(mine: number, theirs: number): Difficulty {
  const r = theirs / Math.max(1, mine);
  return r >= SPARRING.TOUGH_RATIO ? "tougher" : r <= 0.94 ? "easier" : "even";
}

/** Anyone's spider can be challenged, but beating one far weaker than yours earns nothing. */
export const earnsPoints = (mine: number, theirs: number) => theirs >= mine * SPARRING.FAIR_RATIO;
