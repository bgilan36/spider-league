import { useAuth } from "@/auth/AuthProvider";
import { CreateAccountButton } from "@/components/demo/LeaveDemo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import ShareButton from "@/components/share/ShareButton";
import SpeciesName from "@/components/visual/SpeciesName";
import { cn } from "@/lib/utils";
import type { ShareSpider } from "@/lib/share/moments";

export interface Catch {
  spider: ShareSpider;
  /** Set when this player had never found this kind before. */
  newKind?: { count: number; xp: number; badge?: string | null };
  inCup: boolean;
}

/** Shown after every save: what you just added, and the moment to show it off. */
export default function CatchReveal({ spider, newKind, inCup, onClose }: Catch & { onClose: () => void }) {
  const { isDemo } = useAuth();
  const first = newKind?.count === 1;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[96dvh] max-w-sm gap-0 overflow-y-auto p-0">
        <img src={spider.image_url} alt="" className="max-h-[52dvh] w-full object-cover sm:aspect-square" />
        <div className="space-y-4 p-6">
          <div>
            <DialogDescription>{first ? "Your first find" : newKind ? "New in your field guide" : "Added to your spiders"}</DialogDescription>
            <div className="mt-1 flex items-baseline justify-between gap-4">
              <DialogTitle className="font-display min-w-0 break-words text-2xl font-extrabold leading-tight">{spider.nickname}</DialogTitle>
              <p className="shrink-0 text-sm text-muted-foreground"><span className="font-score text-2xl font-bold text-foreground">{spider.power_score}</span> Power</p>
            </div>
            <SpeciesName species={spider.species} className="mt-1 block" />
          </div>
          {newKind && <p className="text-sm">{first ? "One kind found, plenty to go." : `That makes ${newKind.count} different kinds.`} <span className="font-semibold text-success">+{newKind.xp} XP</span></p>}
          {newKind?.badge && <p className="text-sm">You also earned the <span className="font-semibold">{newKind.badge}</span> badge.</p>}
          <p className="text-sm text-muted-foreground">{inCup ? "It's in this Sunday's Spider Cup, and it can start sparring now." : isDemo ? "It can start sparring now. To get a spider into Sunday's Cup, create an account." : "It can start sparring now."}</p>
          <div className={cn("flex gap-3", isDemo && "flex-col")}>
            <CreateAccountButton from="catch" size="lg" />
            <ShareButton size="lg" variant="default" className="flex-1" moment={{ kind: "catch", spider, first, kinds: newKind?.count, inCup }} />
            <Button size="lg" variant="outline" className={cn(!isDemo && "flex-1")} onClick={onClose}>{isDemo ? "Keep playing" : "Done"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
