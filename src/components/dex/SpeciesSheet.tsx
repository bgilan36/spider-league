import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { catchDate } from "@/lib/dates";
import { biteOf, type GuideEntry } from "@/lib/spiderDex/guide";
import { speciesPhoto } from "@/lib/spiderDex/photo";
import { speciesPath } from "@/lib/spiderDex/speciesUrl";
import SmallPhoto from "@/components/visual/SmallPhoto";
import { familyGroup } from "../../../supabase/functions/_shared/family-names.ts";

const BITE = { harmless: "Harmless to people", mild: "Can bite, usually mild", dangerous: "Dangerous" };

/** Everything about one species: how to know it, where to look, and the ones you've caught. */
export default function SpeciesSheet({ entry, signedIn, onClose }: { entry: GuideEntry | null; signedIn: boolean; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [entry?.slug]);
  if (!entry) return null;
  const { species: s, catches } = entry, bite = s && biteOf(s.danger), photo = speciesPhoto(s?.image_url, 960);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-xl gap-0 overflow-y-auto p-0 sm:p-0">
        {s && photo && !failed && <img src={photo} alt={entry.name} onError={() => setFailed(true)} className="aspect-[16/10] w-full object-cover" />}
        <div className="space-y-6 p-5 sm:p-7">
          <div className="pr-8">
            <DialogTitle className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">{entry.name}</DialogTitle>
            <DialogDescription className="mt-1 text-base">{s ? <span className="italic">{s.scientific_name}</span> : "This one isn't in the guide, or the photo only shows the family."}</DialogDescription>
          </div>
          {bite === "dangerous" && <p className="flex items-start gap-2 font-medium text-destructive"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />Keep your distance. Get medical care if you're bitten.</p>}
          {s && (
            <>
              <p className="leading-relaxed">{s.diagnostic_features}.</p>
              <dl className="space-y-2">
                {[["Look in", s.habitat], ["Range", s.us_range], ["Body", `${s.size_min_mm} to ${s.size_max_mm} mm`], ["Bite", BITE[bite!]], ["Family", `${familyGroup(s.family)} (${s.family})`]].map(([k, v]) => <div key={k} className="grid grid-cols-[4.5rem_1fr] gap-3"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
              </dl>
            </>
          )}
          {s && <Link to={speciesPath(s.common_name)} className="inline-block font-medium text-primary hover:underline">Open the full page</Link>}
          <section aria-labelledby="yours-title" className="border-t border-border pt-5">
            <h3 id="yours-title" className="font-semibold">{catches.length ? `You've caught ${catches.length}` : "Not caught yet"}</h3>
            {catches.length ? (
              <ul className="mt-3 space-y-1">
                {catches.map((c) => (
                  <li key={c.id}>
                    <Link to={`/spiders/${c.id}`} className="-mx-2 flex items-center gap-3 rounded-lg p-2 hover:bg-accent">
                      <SmallPhoto src={c.image_url} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{c.nickname}</span>{c.created_at && <span className="block text-sm text-muted-foreground">{catchDate(c.created_at)}</span>}</span>
                      <span className="font-score text-xl font-bold">{c.power_score}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
                <p className="text-muted-foreground">Take a clear photo from a safe distance and it fills this spot.</p>
                <Button asChild><Link to={signedIn ? "/upload" : "/identify"}><Camera /> {signedIn ? "Upload a spider" : "Identify a spider"}</Link></Button>
              </div>
            )}
          </section>
          {s && (s.image_credit || s.wikipedia_url) && (
            <p className="text-xs text-muted-foreground">
              {s.image_credit && photo && !failed && <>Photo: {s.image_credit}. </>}
              {s.wikipedia_url && <a href={s.wikipedia_url} target="_blank" rel="noreferrer" className="underline hover:text-foreground">Read more on Wikipedia</a>}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
