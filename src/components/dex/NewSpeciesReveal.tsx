import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

interface Props {
  open: boolean; onClose: () => void; commonName: string; scientificName?: string; imageUrl: string;
  xpAwarded: number; badgeUnlocked?: string | null; distinctSpecies: number;
}

/** Shown once, the first time a player catches a kind of spider. */
export default function NewSpeciesReveal({ open, onClose, commonName, scientificName, imageUrl, xpAwarded, badgeUnlocked, distinctSpecies }: Props) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm overflow-hidden p-0">
        <img src={imageUrl} alt="" className="aspect-square w-full object-cover" />
        <div className="space-y-4 p-6 pt-3">
          <div>
            <DialogDescription>New in your dex</DialogDescription>
            <DialogTitle className="font-display mt-1 text-2xl font-extrabold leading-tight">{commonName}</DialogTitle>
            {scientificName && <p className="mt-1 italic text-muted-foreground">{scientificName}</p>}
          </div>
          <p className="text-sm">That makes {distinctSpecies} different {distinctSpecies === 1 ? "kind" : "kinds"}. <span className="font-semibold text-success">+{xpAwarded} XP</span></p>
          {badgeUnlocked && <p className="text-sm">You also earned the <span className="font-semibold">{badgeUnlocked}</span> badge.</p>}
          <Button size="lg" className="w-full" onClick={onClose}>Done</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
