import { HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { lockWords } from "@/lib/cupTime";
import { RARITY } from "@/lib/rarity";
import { SPARRING, TOURNAMENT } from "@/lib/tournament";
import { cn } from "@/lib/utils";
import { RARITY_FROM, type Rarity } from "../../supabase/functions/_shared/rarity-levels.ts";

const week = () => [
  ["Catch", "Photograph real spiders all week. Each one is identified and gets six attributes."],
  ["Enter", `Your ${TOURNAMENT.MAX_ENTRIES_PER_USER} strongest catches of the week enter the Cup on their own. Change your lineup on Home whenever you like.`],
  ["Spar", `${SPARRING.PER_DAY} matches a day. Win, and the two attributes that did the most work go up by 1. A tougher opponent is worth 1 more. A spider can earn up to ${SPARRING.MAX_GAIN_PER_WEEK} points a week, and losing costs nothing.`],
  ["Cup", `Entries lock ${lockWords().when}. The bracket plays out right after. At least two spiders have to be in.`],
];
/** Name, what it does in a match, and where it comes from. */
const ATTRIBUTES = [
  ["HP", "How much it can take", "body size and build"],
  ["Damage", "Its bite, the hardest single hit", "fang size and venom"],
  ["Speed", "Who strikes first, and dodging", "how it hunts"],
  ["Defense", "Bracing, which softens every hit", "armor and bulk"],
  ["Venom", "One dose that hurts every turn until the end", "how serious a bite is for people"],
  ["Webcraft", "Webs that spoil a rival's next rolls, then wraps that hit it hardest", "the kind of web it builds"],
];
const LEVELS = (Object.keys(RARITY_FROM) as Rarity[]).reverse();

export const HowItWorksModal = () => (
  <Dialog>
    <DialogTrigger asChild>
      <Button variant="ghost" size="icon" aria-label="How to play"><HelpCircle /></Button>
    </DialogTrigger>
    <DialogContent className="max-w-xl gap-7">
      <DialogHeader>
        <DialogTitle className="text-2xl">How to play</DialogTitle>
        <DialogDescription>One tournament a week, every week.</DialogDescription>
      </DialogHeader>
      <dl className="-my-3.5 divide-y divide-border">
        {week().map(([t, d]) => <div key={t} className="grid grid-cols-[5rem_1fr] gap-4 py-3.5"><dt className="font-semibold">{t}</dt><dd className="text-sm leading-relaxed text-muted-foreground">{d}</dd></div>)}
      </dl>
      <div>
        <h3 className="font-semibold">Attributes</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">They come from the real species, so two spiders of the same kind start out nearly alike.</p>
        <dl className="mt-3 divide-y divide-border border-y border-border text-sm">
          {ATTRIBUTES.map(([name, does, from]) => <div key={name} className="grid grid-cols-[5rem_1fr] gap-4 py-2.5"><dt className="font-medium">{name}</dt><dd>{does}<span className="block text-muted-foreground">From {from}</span></dd></div>)}
        </dl>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground"><span className="font-medium text-foreground">Power</span> is all six added together, and rarity goes by Power.</p>
        <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
          {LEVELS.map((r) => <li key={r} className="flex items-center gap-1.5"><span aria-hidden className={cn("h-2 w-2 rounded-full", RARITY[r].bg)} />{RARITY[r].label}<span className="text-muted-foreground">{RARITY_FROM[r] ? `${RARITY_FROM[r]}+` : `under ${RARITY_FROM.UNCOMMON}`}</span></li>)}
        </ul>
      </div>
      <div>
        <h3 className="font-semibold">How sparring works</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">You take turns attacking and defending until one spider's HP hits zero. Each side rolls a twenty-sided die and adds its attribute. Good timing adds up to 4 more.</p>
      </div>
      <div>
        <h3 className="font-semibold">How a Cup match is decided</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Best of three dice fights, under the sparring rules, with the spiders fighting on their own. The stronger one is favored, but dice are dice. Tap any match afterward to see every roll and why it was won.</p>
      </div>
    </DialogContent>
  </Dialog>
);
