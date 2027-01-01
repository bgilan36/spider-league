import type { StatKey } from "@/lib/tournament";
import type { FightEvent, FightState, Fighter, Guard, Move, Side } from "../../../supabase/functions/_shared/spar-fight.ts";
export { FIGHT, followUp, guardsFor, movesFor, GUARDS, MOVE_STAT, GUARD_STAT, oddsToLand, oddsToStop, strengthOf } from "../../../supabase/functions/_shared/spar-fight.ts";
export type { FightEvent, FightState, Fighter, Guard, Move, Side, Timing, Roll } from "../../../supabase/functions/_shared/spar-fight.ts";

export const MOVE_NAME: Record<Move, string> = { bite: "Bite", venom: "Venom", web: "Web", wrap: "Wrap", pounce: "Pounce" };
export const GUARD_NAME: Record<Guard, string> = { dodge: "Dodge", brace: "Brace" };
export const STAT_NAME: Record<StatKey, string> = { hit_points: "HP", damage: "Damage", speed: "Speed", defense: "Defense", venom: "Venom", webcraft: "Webcraft" };

export interface SparCorner { id: string; nickname: string; species: string; image_url: string; power_score: number; owner_name?: string }
export interface FightResult { won: boolean; gains: Partial<Record<StatKey, number>>; rounds: number; power_before: number; power_after: number; room: number; no_points?: boolean }
export interface LiveFight { fight_id: string; turn: number; fight: FightState; mine: SparCorner; opponent: SparCorner; difficulty: "easier" | "even" | "tougher"; no_points?: boolean; result?: FightResult | null }
export interface TurnResult extends LiveFight { events: FightEvent[]; /** Said after the dice, when something outside the fight stepped in. */ note?: string }

/** One plain sentence for what just happened. */
export function tell(e: FightEvent, names: Record<Side, string>): string {
  if (e.type === "poison") return `Poison takes ${e.damage} from ${names[e.on]}.`;
  if (e.type === "over") return `${names[e.winner]} wins.`;
  const by = names[e.by], to = names[e.by === "me" ? "foe" : "me"];
  if (!e.landed) return e.guard === "dodge" ? `${to} dodges it completely.` : `${to} holds firm and takes only ${e.damage}.`;
  const lead = e.critical ? "Critical hit. " : "";
  const did = e.move === "bite" ? `${by} bites for ${e.damage}` : e.move === "venom" ? `${by}'s fangs do ${e.damage}` : e.move === "wrap" ? `${by} wraps ${to} in silk for ${e.damage}` : e.move === "pounce" ? `${by} pounces for ${e.damage}` : `${by}'s web hits for ${e.damage}`;
  return `${lead}${did}${e.poisoned ? " and the venom takes hold" : e.tangled ? ` and tangles ${to}` : e.guard === "brace" ? ", softened by the brace" : ""}.`;
}

