/** The supplied artwork, unchanged, plus champion/lockup and champion/wordmark: the same logo with CHAMPION set in gold between the legs. Sizes keep space on the page while an image loads. */
export type Surface = "dark" | "light";
const root = `${import.meta.env.BASE_URL}brand/spider-league`;

export const artUrl = (state: "league" | "champion", layout: string, surface: Surface) => `${root}/${state}/${layout}-${surface}.svg`;

export const RATIO = {
  horizontal: 1347.5783 / 228,
  display: 1085 / 829,
  lockup: 1085 / 829,
  symbol: 322 / 317,
  micro: 322 / 310,
  wordmark: 1085 / 169,
  crown: 184 / 81,
} as const;
