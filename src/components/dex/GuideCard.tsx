import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ShieldAlert } from "lucide-react";
import LeagueBrand from "@/components/brand/LeagueBrand";
import { biteOf, type GuideEntry } from "@/lib/spiderDex/guide";
import { speciesPhoto } from "@/lib/spiderDex/photo";
import { speciesPath } from "@/lib/spiderDex/speciesUrl";
import { cn } from "@/lib/utils";

/** One species: your best photo once you've caught it, a reference photo until then. */
export default function GuideCard({ entry, collecting, onOpen }: { entry: GuideEntry; collecting: boolean; onOpen: () => void }) {
  const { species, catches } = entry, best = catches[0];
  const [failed, setFailed] = useState(false);
  const src = best?.image_url ?? speciesPhoto(species?.image_url, 500);
  const missing = collecting && !best;
  const inside = (
    <>
      <span className={cn("relative block aspect-square overflow-hidden rounded-xl bg-card", best && "ring-2 ring-primary")}>
        {src && !failed
          ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} className={cn("h-full w-full object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transform-none", missing && "opacity-55 grayscale group-hover:opacity-100 group-hover:grayscale-0 group-focus-visible:opacity-100 group-focus-visible:grayscale-0")} />
          : <span className="grid h-full place-items-center opacity-30"><LeagueBrand layout="symbol" width={72} decorative /></span>}
        {best && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-primary px-2 py-1 text-xs font-semibold leading-none text-primary-foreground"><Check className="h-3.5 w-3.5" strokeWidth={3} />{catches.length > 1 ? `${catches.length} caught` : "Caught"}</span>}
      </span>
      <span className="mt-2.5 block text-sm font-semibold leading-snug group-hover:underline">{entry.name}</span>
      {best ? <span className="mt-0.5 block truncate text-sm text-muted-foreground">Best {best.power_score} Power</span>
        : species && <span className="mt-0.5 block truncate text-sm italic text-muted-foreground">{species.scientific_name}</span>}
      {species && biteOf(species.danger) === "dangerous" && <span className="mt-1 flex items-center gap-1.5 text-sm text-destructive"><ShieldAlert className="h-4 w-4 shrink-0" />Dangerous bite</span>}
    </>
  );
  const look = "group block min-w-0 self-start rounded-xl text-left";
  // A real link to the species' own page, so it can be opened in a tab, shared and found by search engines. A plain click opens it here.
  return species
    ? <Link to={speciesPath(species.common_name)} className={look} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); onOpen(); }}>{inside}</Link>
    : <button type="button" onClick={onOpen} className={look}>{inside}</button>;
}
