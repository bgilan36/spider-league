import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { RARITY, normalizeRarity } from "@/lib/rarity";
import { cn } from "@/lib/utils";
import { RARITY_FROM, type Rarity } from "../../supabase/functions/_shared/rarity-levels.ts";

const LEVELS = Object.keys(RARITY_FROM) as Rarity[];
const range = (r: Rarity, i: number) => (i === 0 ? `${RARITY_FROM[r]} or more` : r === "COMMON" ? `Under ${RARITY_FROM[LEVELS[i - 1]]}` : `${RARITY_FROM[r]} to ${RARITY_FROM[LEVELS[i - 1]] - 1}`);

/** What a rarity means, on hover: how much Power it takes, and how many spiders get there. */
function Levels({ rarity }: { rarity?: string | null }) {
  const { data } = useQuery({
    queryKey: ["rarity-share"], staleTime: 60 * 60_000, retry: 1,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_rarity_distribution");
      if (error) throw error;
      return Object.fromEntries((data as { rarity: Rarity; percentage: number }[]).map((d) => [d.rarity, Number(d.percentage)])) as Record<Rarity, number>;
    },
  });
  const own = normalizeRarity(rarity);
  return (
    <>
      <p className="font-semibold">Rarity goes by Power</p>
      <table className="mt-2 text-left">
        <thead className="sr-only"><tr><th>Rarity</th><th>Power</th><th>Share of the league's spiders</th></tr></thead>
        <tbody>
          {LEVELS.map((r, i) => (
            <tr key={r} className={cn(r === own ? "font-semibold" : "text-muted-foreground")}>
              <td className="py-0.5 pr-4"><span aria-hidden className={cn("mr-2 inline-block h-2 w-2 rounded-full", RARITY[r].bg)} />{RARITY[r].label}</td>
              <td className="pr-4 tabular-nums">{range(r, i)}</td>
              <td className="text-right tabular-nums">{data ? `${Math.round(data[r] ?? 0)}%` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export default function RarityDistributionTooltip({ rarity, children }: { rarity?: string | null; children: ReactNode }) {
  return (
    <Tooltip delayDuration={150}>
      <TooltipTrigger asChild><span className="inline-flex">{children}</span></TooltipTrigger>
      <TooltipContent className="p-3.5"><Levels rarity={rarity} /></TooltipContent>
    </Tooltip>
  );
}
