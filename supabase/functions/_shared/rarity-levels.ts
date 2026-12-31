/** The Power each rarity starts at. These match public.rarity_thresholds, which has the final say when a spider is saved. */
export const RARITY_FROM = { LEGENDARY: 453, EPIC: 368, RARE: 323, UNCOMMON: 300, COMMON: 0 } as const;
export type Rarity = keyof typeof RARITY_FROM;

export function rarityOf(power: number): Rarity {
  return (Object.keys(RARITY_FROM) as Rarity[]).find((r) => power >= RARITY_FROM[r]) ?? "COMMON";
}
