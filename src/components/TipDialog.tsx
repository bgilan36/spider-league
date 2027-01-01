import { useRef, useState, type ReactNode } from "react";
import { Coffee, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { payPalLink, TIP_TO, tipAmount, venmoLinks } from "@/lib/tip";

/** Lucide has no burrito, so this one is drawn to match. */
const Burrito = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
    <g transform="rotate(35 12 12)"><path d="M7.5 10V6.5a4.5 4.5 0 0 1 9 0V10" /><path d="m7 10.5 1.7 1.5 1.6-1.5L12 12l1.7-1.5 1.6 1.5 1.7-1.5V19a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 7 19z" /><path d="M10.3 6.6h.01M13.2 5.6h.01M12.4 8.6h.01" /></g>
  </svg>
);

const ROW = "flex min-h-14 cursor-pointer items-center gap-3.5 rounded-lg border border-border px-4 transition-colors hover:bg-accent has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[input[type=radio]:focus-visible]:ring-2 has-[input[type=radio]:focus-visible]:ring-ring";
const ICON = "h-5 w-5 shrink-0 text-primary";

/** An optional tip to the people who make the league. It opens only when someone asks for it. */
export default function TipDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const phone = useIsMobile();
  const [choice, setChoice] = useState("5");
  const [own, setOwn] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const dollars = tipAmount(choice === "own" ? own : choice);
  const venmo = dollars ? venmoLinks(dollars) : null, newTab = { target: "_blank", rel: "noopener noreferrer" };
  const radio = (value: string) => <input type="radio" name="tip" value={value} checked={choice === value} onChange={() => setChoice(value)} className="sr-only" />;
  const pay = (name: string, href: string | undefined, sameTab = false) => href
    ? <Button asChild size="lg" className="flex-1"><a href={href} {...(sameTab ? {} : newTab)}>Open {name}</a></Button>
    : <Button size="lg" className="flex-1" disabled>Open {name}</Button>;
  const set = (value: string, icon: ReactNode, label: string) => <label className={ROW}>{radio(value)}{icon}<span className="flex-1 font-medium">{label}</span><span className="tabular-nums text-muted-foreground">${value}</span></label>;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Tip the team</DialogTitle>
          <DialogDescription>Spider League is free to play. If you're enjoying it, you can leave a tip. It won't change anything in the game.</DialogDescription>
        </DialogHeader>
        <fieldset className="space-y-2.5">
          <legend className="sr-only">How much</legend>
          {set("5", <Coffee aria-hidden className={ICON} />, "Buy us a coffee")}
          {set("10", <Burrito className={ICON} />, "Buy us a burrito")}
          <label className={ROW} onClick={() => field.current?.focus()}>
            {radio("own")}<Coins aria-hidden className={ICON} /><span className="flex-1 font-medium">Another amount</span>
            <span className="flex items-center gap-1 text-muted-foreground">$
              <input ref={field} inputMode="decimal" autoComplete="off" maxLength={8} aria-label="Amount in dollars" aria-invalid={choice === "own" && !!own.trim() && !dollars} aria-describedby="tip-help" value={own} onFocus={() => setChoice("own")} onChange={(e) => setOwn(e.target.value)}
                className="h-10 w-20 rounded-md border border-input bg-background px-2.5 text-right text-base tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </span>
          </label>
          {choice === "own" && own.trim() && !dollars && <p role="alert" className="text-sm text-destructive">Enter an amount, such as 20 or 7.50.</p>}
        </fieldset>
        <div>
          <div className="flex gap-3">
            {pay("Venmo", phone ? venmo?.app : venmo?.web, phone)}
            {TIP_TO.payPal && pay("PayPal", dollars ? payPalLink(dollars) : undefined)}
          </div>
          <p id="tip-help" className="mt-3 text-sm text-muted-foreground">
            Nothing is charged until you confirm it there.{phone && venmo && <> No Venmo app? <a href={venmo.web} {...newTab} className="font-medium text-primary hover:underline">Use their website</a>.</>}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
