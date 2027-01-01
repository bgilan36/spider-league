import SmallPhoto from "@/components/visual/SmallPhoto";
import { cn } from "@/lib/utils";
import type { ClimbSpider } from "@/lib/climb/climb";

/** The line of silk a spider has climbed: everyone it has beaten, and who it's facing now. */
export default function SilkLine({ beaten, foe, className }: { beaten: ClimbSpider[]; foe?: ClimbSpider; className?: string }) {
  const shown = beaten.slice(-5), hidden = beaten.length - shown.length;
  return (
    <div aria-hidden className={cn("relative flex h-9 min-w-0 flex-1 items-center", className)}>
      <span className="absolute inset-x-0 top-1/2 h-px bg-foreground/35" />
      <span className="relative flex items-center gap-2">
        {hidden > 0 && <span className="bg-background pr-1 text-sm text-muted-foreground">+{hidden}</span>}
        {shown.map((s) => <SmallPhoto key={s.id} src={s.image_url} className="h-7 w-7 rounded-full object-cover opacity-70 ring-2 ring-background" />)}
        {foe && <SmallPhoto src={foe.image_url} className="h-9 w-9 rounded-full object-cover ring-2 ring-primary" />}
      </span>
    </div>
  );
}
