import { Link } from "react-router-dom";
import { Play } from "lucide-react";
import { CupLogo, CupTitle } from "@/components/brand/CupAward";
import { Button } from "@/components/ui/button";
import type { CupResult } from "@/lib/cupAward";
import { splitSpecies } from "@/lib/species.js";
import type { Participant } from "@/lib/tournament";

/** The latest Cup winner, under the gold logo until someone takes it on Sunday. */
export default function ReigningChampion({ result, champion }: { result: CupResult; champion: Participant }) {
  return (
    <section aria-label="Reigning Cup champion" className="overflow-hidden rounded-2xl bg-card md:grid md:grid-cols-2">
      {champion.image_url && <div className="relative aspect-[4/3] md:aspect-auto"><img src={champion.image_url} alt={champion.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" /></div>}
      <div className="flex flex-col items-start justify-center p-6 sm:p-10 lg:p-12">
        <CupLogo result={result} width={248} className="w-[12.5rem] sm:w-[15.5rem]" />
        <CupTitle result={result} short className="mt-8" />
        <h2 className="font-display mt-1 max-w-full break-words text-4xl font-extrabold leading-[1.05] sm:text-5xl md:text-4xl lg:text-5xl">{champion.name}</h2>
        <p className="mt-2 text-muted-foreground">{champion.is_wild ? "A wild challenger" : splitSpecies(champion.species).common}{champion.owner_name ? `, caught by ${champion.owner_name}` : ""}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button asChild variant="outline"><Link to={`/week/${result.cupId}`}><Play /> Watch the Cup</Link></Button>
          <p className="text-sm text-muted-foreground">Up for grabs again on Sunday.</p>
        </div>
      </div>
    </section>
  );
}
