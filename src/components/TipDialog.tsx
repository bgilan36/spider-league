import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useIsMobile } from "@/hooks/use-mobile";

const PAY_TO = "Brian-Gilan", NOTE = "Spider League tip";

/** Optional tip to the people who make the league. */
export default function TipDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const phone = useIsMobile();
  const [amount, setAmount] = useState("5");
  const dollars = /^\d{1,4}(\.\d{1,2})?$/.test(amount.trim()) && Number(amount) > 0 ? Number(amount).toFixed(2) : null;
  const pay = new URLSearchParams({ txn: "pay", ...(dollars ? { amount: dollars } : {}), note: NOTE });
  const web = `https://venmo.com/u/${PAY_TO}?${pay}`, app = `venmo://paycharge?${pay}&recipients=${PAY_TO}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Tip the makers</DialogTitle>
          <DialogDescription>Spider League is free to play. If you'd like to chip in, it goes to @{PAY_TO} on Venmo.</DialogDescription>
        </DialogHeader>
        <div>
          <Label htmlFor="tip-amount">Amount in dollars</Label>
          <div className="mt-2 flex gap-2">
            {["5", "10", "20"].map((n) => <Button key={n} type="button" variant={amount === n ? "default" : "outline"} aria-pressed={amount === n} className="h-12 px-4 md:h-11" onClick={() => setAmount(n)}>${n}</Button>)}
            <Input id="tip-amount" inputMode="decimal" value={amount} aria-invalid={!dollars} onChange={(e) => setAmount(e.target.value)} className="h-12 min-w-0 flex-1 md:h-11" />
          </div>
          {!dollars && <p role="alert" className="mt-2 text-sm text-destructive">Enter an amount, such as 5 or 7.50.</p>}
        </div>
        <div className="mt-1 flex flex-col gap-2">
          {dollars ? <Button asChild size="lg"><a href={phone ? app : web} {...(phone ? {} : { target: "_blank", rel: "noopener noreferrer" })}>Open Venmo</a></Button> : <Button size="lg" disabled>Open Venmo</Button>}
          {phone && dollars && <Button asChild variant="ghost"><a href={web} target="_blank" rel="noopener noreferrer">Use Venmo's website</a></Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
