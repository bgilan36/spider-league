export function splitSpecies(label: string | null | undefined): {
  common: string;
  scientific: string;
  level: "species" | "genus" | "family" | "unknown";
};
/** One way to write a kind of spider: singular, in title case, "Orbweaver" as one word. */
export { kindName } from "../../supabase/functions/_shared/kind-name.ts";
