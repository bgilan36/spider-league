import { Link } from "react-router-dom";
import ShareButton from "@/components/ShareButton";
import SparButton from "@/components/spar/SparButton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import PowerLabel from "@/components/visual/PowerLabel";
import RarityBadge from "@/components/visual/RarityBadge";
import SpeciesName from "@/components/visual/SpeciesName";
import SpiderPhoto from "@/components/visual/SpiderPhoto";
import StatBar from "@/components/visual/StatBar";
import { ensureShareCard } from "@/lib/ensureShareCard";
import { splitSpecies } from "@/lib/species.js";
import { generateSpiderShareImage } from "@/lib/spiderShareImage";

interface Spider {
  id: string; nickname: string; species: string; image_url: string;
  rarity: "COMMON" | "RARE" | "EPIC" | "LEGENDARY" | "UNCOMMON";
  power_score: number; hit_points: number; damage: number; speed: number; defense: number; venom: number; webcraft: number;
  is_approved: boolean; owner_id?: string; created_at?: string; xp?: number; level?: number; share_image_url?: string | null;
}

/** A quick look at a spider. The full story is on its own page. */
export default function SpiderDetailsModal({ spider, isOpen, onClose }: { spider: Spider | null; isOpen: boolean; onClose: () => void }) {
  if (!spider) return null;
  const card = () => generateSpiderShareImage({ nickname: spider.nickname, species: spider.species, rarity: spider.rarity, powerScore: spider.power_score, imageUrl: spider.image_url });
  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] w-[95vw] max-w-2xl overflow-y-auto">
        <div className="grid gap-6 md:grid-cols-2">
          <SpiderPhoto src={spider.image_url} alt="" rarity={spider.rarity} />
          <div className="min-w-0">
            <RarityBadge rarity={spider.rarity} />
            <DialogTitle className="font-display mt-3 break-words text-2xl font-bold leading-tight">{spider.nickname}</DialogTitle>
            <DialogDescription asChild><p className="mt-1"><SpeciesName species={spider.species} /></p></DialogDescription>
            <PowerLabel value={spider.power_score} size="lg" className="mt-4" />
            <div className="mt-5 space-y-3">
              <StatBar stat="hp" value={spider.hit_points} />
              <StatBar stat="damage" value={spider.damage} />
              <StatBar stat="speed" value={spider.speed} />
              <StatBar stat="defense" value={spider.defense} />
              <StatBar stat="venom" value={spider.venom} />
              <StatBar stat="webcraft" value={spider.webcraft} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <SparButton spider={spider} className="w-full sm:w-auto sm:flex-1" onNavigate={onClose} />
          <Button asChild variant="outline" className="flex-1"><Link to={`/spiders/${spider.id}`} onClick={onClose}>Open its page</Link></Button>
          <ShareButton
            title={`Meet ${spider.nickname}`}
            text={`${spider.nickname}, a ${splitSpecies(spider.species).common.toLowerCase()} with ${spider.power_score} Power in Spider League.`}
            hashtags={["SpiderLeague"]}
            variant="outline"
            size="default"
            imageFileName={`spider-league-${spider.nickname.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`}
            getShareImage={card}
            prepareShareUrl={async () => (await ensureShareCard({ kind: "spider", id: spider.id, existingImageUrl: spider.share_image_url ?? null, generate: card })).shareUrl}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
