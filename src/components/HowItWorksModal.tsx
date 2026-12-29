import { HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { SPARRING, TOURNAMENT } from "@/lib/tournament";

const WEEK = [
  ["Catch", "Photograph real spiders all week. Each one is identified and gets six attributes."],
  ["Enter", `Your ${TOURNAMENT.MAX_ENTRIES_PER_USER} strongest catches of the week enter the Cup on their own. Change your lineup on Home whenever you like.`],
  ["Spar", `${SPARRING.PER_DAY} matches a day. Win, and the attributes that won your rounds go up by 1. A tougher opponent is worth 1 more. A spider can earn up to ${SPARRING.MAX_GAIN_PER_WEEK} points a week, and losing costs nothing.`],
  ["Cup", "Entries lock Sunday at 5 pm Pacific. The bracket plays out right after. At least two spiders have to be in."],
];
const ATTRIBUTES = [
  ["HP", "Body size and build"], ["Damage", "Fang size and venom"], ["Speed", "How it hunts"],
  ["Defense", "Armor and bulk"], ["Venom", "How serious a bite is for people"], ["Webcraft", "What kind of web it builds"],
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
        <h3 className="font-semibold">How a match is decided</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Best of three. Each round picks one attribute at random. The stronger spider is favored, but upsets happen.</p>
      </div>
    </DialogContent>
  </Dialog>
);
