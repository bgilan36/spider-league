import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import SectionHeading from "@/components/ui/section-heading";
import { ScrollArrows, ScrollRow, useScrollRow } from "@/components/ui/scroll-row";
import SmallPhoto from "@/components/visual/SmallPhoto";
import RarityBadge from "@/components/visual/RarityBadge";
import { supabase } from "@/integrations/supabase/client";
import { STARTER_IMAGE_PATTERN } from "@/lib/tournament";
import { catchDate } from "@/lib/dates";
import { splitSpecies } from "@/lib/species.js";

const SHOWN = 12, ITEM = "w-[42%] shrink-0 snap-start sm:w-[calc((100%-3rem)/4)] lg:w-[calc((100%-5rem)/6)]";

/** The latest spiders from the whole league. */
export default function NewCatches() {
  const { data, isError } = useQuery({
    queryKey: ["new-catches"],
    queryFn: async () => {
      const { data, error } = await supabase.from("spiders")
        .select("id, owner_id, nickname, species, image_url, rarity, power_score, created_at")
        .eq("is_approved", true).not("image_url", "like", STARTER_IMAGE_PATTERN)
        .order("created_at", { ascending: false }).limit(SHOWN * 2);
      if (error) throw error;
      // The same spider photographed twice is shown once.
      const seen = new Set<string>();
      return data.filter((s) => { const who = `${s.owner_id}:${s.nickname.trim().toLowerCase()}`; return !seen.has(who) && seen.add(who); }).slice(0, SHOWN);
    },
  });
  const row = useScrollRow({ count: data?.length ?? 0 });
  // Extra, not essential: with nothing to show, the page is fine without it.
  if (isError || data?.length === 0) return null;
  return (
    <section aria-labelledby="new-title">
      <SectionHeading id="new-title" title="Just caught" action={<ScrollArrows edges={row.edges} move={row.move} label="spiders" />} />
      <ScrollRow row={row} label="Just caught">
        {data ? data.map((s) => (
          <Link key={s.id} to={`/spiders/${s.id}`} className={`group ${ITEM}`}>
            <SmallPhoto src={s.image_url} alt="" loading="lazy" className="aspect-square w-full rounded-xl bg-secondary object-cover" />
            <p className="mt-2.5 truncate text-sm font-semibold group-hover:underline">{s.nickname}</p>
            <p className="truncate text-sm text-muted-foreground">{splitSpecies(s.species).common}</p>
            <p className="text-sm text-muted-foreground"><time dateTime={s.created_at}>{catchDate(s.created_at)}</time></p>
            <div className="mt-2 flex items-center justify-between gap-2"><RarityBadge rarity={s.rarity} /><span className="font-score text-lg font-bold" aria-label={`${s.power_score} Power`}>{s.power_score}</span></div>
          </Link>
        )) : Array.from({ length: 6 }, (_, i) => (
          <div key={i} aria-hidden className={`animate-pulse ${ITEM}`}><div className="aspect-square rounded-xl bg-card" /><div className="mt-2.5 h-[3.75rem]"><div className="h-4 w-3/4 rounded bg-card" /><div className="mt-1.5 h-4 w-1/2 rounded bg-card" /></div><div className="mt-2 h-7 w-20 rounded-full bg-card" /></div>
        ))}
      </ScrollRow>
    </section>
  );
}
