export function splitSpecies(label: string | null | undefined): {
  common: string;
  scientific: string;
  level: "species" | "genus" | "family" | "unknown";
};
