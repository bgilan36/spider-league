import SmallPhoto from "@/components/visual/SmallPhoto";
import { CLIMB, type ClimbSpider } from "@/lib/climb/climb";

/** The way to the Demo Cup: everyone beaten, who it's facing now, and the places still to fill. */
export default function SilkLine({ beaten, foe }: { beaten: ClimbSpider[]; foe: ClimbSpider }) {
  const left = CLIMB.MATCHES - beaten.length - 1;
  return (
    <div aria-hidden className="relative flex h-9 items-center">
      <span className="absolute inset-x-0 top-1/2 h-px bg-foreground/35" />
      <span className="relative flex items-center gap-3">
        {beaten.map((s) => <SmallPhoto key={s.id} src={s.image_url} className="h-7 w-7 rounded-full object-cover opacity-70 ring-2 ring-background" />)}
        <SmallPhoto src={foe.image_url} className="h-9 w-9 rounded-full object-cover ring-2 ring-primary" />
        {Array.from({ length: left }, (_, i) => <span key={i} className="h-7 w-7 rounded-full border-2 border-dashed border-foreground/35 bg-background" />)}
      </span>
    </div>
  );
}
