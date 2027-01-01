import { RATIO } from "@/components/brand/art";
import { cn } from "@/lib/utils";

/** What three wins in a row earn: the Champion logo, gold web and all, with DEMO CHAMPION between the legs. The one without DEMO is only for the winner of a real Spider Cup.
 *  Keep it 200px or wider so the words read. */
export default function DemoChampion({ className }: { className?: string }) {
  return <img src={`${import.meta.env.BASE_URL}brand/spider-league/demo/champion-dark.svg`} alt="Spider League Demo Champion" width={1085} height={Math.round(1085 / RATIO.lockup)} decoding="async" className={cn("h-auto", className)} />;
}
