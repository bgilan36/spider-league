import { splitSpecies } from "@/lib/species.js";
import { cn } from "@/lib/utils";

/** Common name first, scientific name in italics after it. */
export default function SpeciesName({ species, className, scientific = true }: { species: string; className?: string; scientific?: boolean }) {
  const s = splitSpecies(species);
  return (
    <span className={cn("text-muted-foreground", className)}>
      {s.common}
      {scientific && s.scientific && <span className="ml-1.5 italic opacity-75">{s.scientific}</span>}
    </span>
  );
}
