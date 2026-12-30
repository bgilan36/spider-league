import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import SectionHeading from "@/components/ui/section-heading";
import { ScrollArrows, ScrollRow, useScrollRow } from "@/components/ui/scroll-row";
import RarityBadge from "@/components/visual/RarityBadge";
import { supabase } from "@/integrations/supabase/client";
import { STARTER_IMAGE_PATTERN } from "@/lib/tournament";
import { catchDate } from "@/lib/dates";
import { splitSpecies } from "@/lib/species.js";

/** The latest spiders from the whole league. */
export default function NewCatches() {
  const { data = [] } = useQuery({
    queryKey: ["new-catches"],
    queryFn: async () => {
      const { data, error } = await supabase.from("spiders")
        .select("id, nickname, species, image_url, rarity, power_score, created_at, profiles(display_name)")
        .eq("is_approved", true).not("image_url", "like", STARTER_IMAGE_PATTERN)
        .order("created_at", { ascending: false }).limit(12);
      if (error) throw error;
      return data as any[];
    },
  });
  const row = useScrollRow({ count: data.length });
  if (!data.length) return null;
  return (
    <section aria-labelledby="new-title">
      <SectionHeading id="new-title" title="Just caught" action={<ScrollArrows edges={row.edges} move={row.move} label="spiders" />} />
      <ScrollRow row={row} label="Just caught">
        {data.map((s) => (
          <Link key={s.id} to={`/spiders/${s.id}`} className="group w-[42%] shrink-0 snap-start sm:w-[calc((100%-3rem)/4)] lg:w-[calc((100%-5rem)/6)]">
            <img src={s.image_url} alt="" loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
            <p className="mt-2.5 truncate text-sm font-semibold group-hover:underline">{s.nickname}</p>
            <p className="truncate text-sm text-muted-foreground">{splitSpecies(s.species).common}</p>
            <p className="text-sm text-muted-foreground"><time dateTime={s.created_at}>{catchDate(s.created_at)}</time></p>
            <div className="mt-2 flex items-center justify-between gap-2"><RarityBadge rarity={s.rarity} /><span className="font-score text-lg font-bold">{s.power_score}</span></div>
          </Link>
        ))}
      </ScrollRow>
    </section>
  );
}
