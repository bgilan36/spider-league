import { HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { SPARRING, TOURNAMENT } from "@/lib/tournament";

const WEEK = [
  ["Catch", "Photograph real spiders all week. Each one is identified and gets six attributes."],
  ["Enter", `Your ${TOURNAMENT.MAX_ENTRIES_PER_USER} strongest catches of the week enter the Cup on their own. Change your lineup on Home whenever you like.`],
  ["Spar", `${SPARRING.PER_DAY} matches a day. Win, and the two attributes that did the most work go up by 1. A tougher opponent is worth 1 more. A spider can earn up to ${SPARRING.MAX_GAIN_PER_WEEK} points a week, and losing costs nothing.`],
  ["Cup", "Entries lock Sunday at 5 pm Pacific. The bracket plays out right after. At least two spiders have to be in."],
];
const ATTRIBUTES = [
  ["HP", "Body size and build"], ["Damage", "Fang size and venom"], ["Speed", "How it hunts"],
  ["Defense", "Armor and bulk"], ["Venom", "How serious a bite is for people"], ["Webcraft", "What kind of web it builds"],
];

const SPAR_USES = [
  ["HP", "How much it can take"], ["Speed", "Who strikes first, and dodging"], ["Defense", "Bracing, which softens every hit"],
  ["Damage", "Bite, the hardest single hit"], ["Venom", "One dose of poison that hurts every turn until the end"], ["Webcraft", "Webs that tangle, so its next rolls are worse. Then wraps, which hit a tangled spider hardest"],
];

export const HowItWorksModal = () => (
  <Dialog>
    <DialogTrigger asChild>
      <Button variant="ghost" size="icon" aria-label="How to play"><HelpCircle /></Button>
    </DialogTrigger>
    <DialogContent className="max-h-[85dvh] w-[95vw] max-w-xl overflow-y-auto">
      <DialogHeader>
        <DialogTitle className="font-display text-2xl font-bold">How to play</DialogTitle>
        <DialogDescription>One tournament a week, every week.</DialogDescription>
      </DialogHeader>
      <dl className="divide-y divide-border">
        {WEEK.map(([t, d]) => <div key={t} className="grid grid-cols-[4rem_1fr] gap-4 py-3.5"><dt className="font-semibold">{t}</dt><dd className="text-sm leading-relaxed text-muted-foreground">{d}</dd></div>)}
      </dl>
      <div>
        <h3 className="font-semibold">Attributes</h3>
        <p className="mt-1 text-sm text-muted-foreground">They come from the real species. Two spiders of the same kind differ by a few points at most. Power is all six added together.</p>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {ATTRIBUTES.map(([t, d]) => <div key={t} className="flex justify-between gap-3"><dt className="font-medium">{t}</dt><dd className="text-right text-muted-foreground">{d}</dd></div>)}
        </dl>
      </div>
      <div>
        <h3 className="font-semibold">How sparring works</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">You take turns attacking and defending until one spider's HP hits zero. Each side rolls a twenty-sided die and adds its attribute. Good timing adds up to 4 more.</p>
        <dl className="mt-3 space-y-1.5 text-sm">
          {SPAR_USES.map(([t, d]) => <div key={t} className="grid grid-cols-[5.5rem_1fr] gap-3"><dt className="font-medium">{t}</dt><dd className="text-muted-foreground">{d}</dd></div>)}
        </dl>
      </div>
      <div>
        <h3 className="font-semibold">How a Cup match is decided</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Best of three dice fights, under the sparring rules, with the spiders fighting on their own. The stronger one is favored, but dice are dice. Tap any match afterward to see every roll and why it was won.</p>
      </div>
    </DialogContent>
  </Dialog>
);
