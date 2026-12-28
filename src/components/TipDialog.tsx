import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

/** Optional tip to the people who make the league. */
export default function TipDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [selectedAmount, setSelectedAmount] = useState("5");

  const normalizedAmount = useMemo(() => {
    const parsed = Number.parseFloat(selectedAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return parsed.toFixed(2);
  }, [selectedAmount]);

  const venmoWebUrl = useMemo(() => {
    if (!normalizedAmount) return 'https://venmo.com/u/Brian-Gilan';
    const params = new URLSearchParams({
      txn: 'pay',
      amount: normalizedAmount,
      note: 'Spider League tip',
    });
    return `https://venmo.com/u/Brian-Gilan?${params.toString()}`;
  }, [normalizedAmount]);

  const venmoAppUrl = useMemo(() => {
    if (!normalizedAmount) return 'venmo://users/Brian-Gilan';
    const params = new URLSearchParams({
      txn: 'pay',
      recipients: 'Brian-Gilan',
      amount: normalizedAmount,
      note: 'Spider League tip',
    });
    return `venmo://paycharge?${params.toString()}`;
  }, [normalizedAmount]);

  return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Support Spider League</DialogTitle>
            <DialogDescription>Tip the devs on Venmo. Quick tip is $5, or enter your own amount.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {['5', '10', '20'].map((amount) => (
                <Button key={amount} type="button" variant={selectedAmount === amount ? 'default' : 'outline'} onClick={() => setSelectedAmount(amount)}>
                  ${amount}
                </Button>
              ))}
            </div>

            <div className="space-y-2">
              <label htmlFor="custom-tip-amount" className="text-sm font-medium">Custom amount (USD)</label>
              <Input
                id="custom-tip-amount"
                inputMode="decimal"
                placeholder="5.00"
                value={selectedAmount}
                onChange={(e) => setSelectedAmount(e.target.value)}
              />
            </div>

            <div className="text-sm text-muted-foreground">
              Venmo username: <span className="font-medium text-foreground">@Brian-Gilan</span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <Button asChild disabled={!normalizedAmount}><a href={venmoAppUrl}>Open Venmo App</a></Button>
              <Button asChild variant="outline" disabled={!normalizedAmount}>
                <a href={venmoWebUrl} target="_blank" rel="noopener noreferrer">Pay on Venmo Web</a>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
  );
}
