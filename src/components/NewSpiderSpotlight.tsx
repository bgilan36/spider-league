import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import PowerScoreArc from "@/components/PowerScoreArc";
import ClickableUsername from "@/components/ClickableUsername";
import SpiderDetailsModal from "@/components/SpiderDetailsModal";
import { Sparkles } from "lucide-react";
import InstantBattleButton from "@/components/InstantBattleButton";
import SpiderPhoto from "@/components/visual/SpiderPhoto";
import RarityBadge from "@/components/visual/RarityBadge";

interface Spider {
  id: string;
  nickname: string;
  species: string;
  image_url: string;
  rarity: "COMMON" | "RARE" | "EPIC" | "LEGENDARY" | "UNCOMMON";
  power_score: number;
  owner_id: string;
  created_at: string;
  hit_points: number;
  damage: number;
  speed: number;
  defense: number;
  venom: number;
  webcraft: number;
  special_attacks?: any;
  is_approved: boolean;
}

interface Profile {
  display_name: string | null;
  avatar_url: string | null;
}

function SpotlightHeading() {
  return (
    <div className="mb-4 flex items-center gap-2">
      <Sparkles className="h-4 w-4 text-primary" />
      <h2 className="text-base font-semibold sm:text-lg">New Spider Spotlight</h2>
    </div>
  );
}

const NewSpiderSpotlight = () => {
  const [newestSpider, setNewestSpider] = useState<Spider | null>(null);
  const [ownerProfile, setOwnerProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    fetchNewestSpider();
  }, []);

  const fetchNewestSpider = async () => {
    try {
      const { data: spider, error } = await supabase
        .from("spiders")
        .select("*")
        .eq("is_approved", true)
        .not("nickname", "ilike", "%Starter Spider")
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (error) throw error;
      if (spider) {
        setNewestSpider(spider as Spider);
        const { data: profile } = await supabase
          .from("profiles")
          .select("display_name, avatar_url")
          .eq("id", spider.owner_id)
          .single();
        if (profile) setOwnerProfile(profile);
      }
    } catch (error) {
      console.error("Error fetching newest spider:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <section className="mb-8 sm:mb-10">
        <SpotlightHeading />
        <Card>
          <CardContent className="flex items-center justify-center p-8">
            <p className="text-sm text-muted-foreground">Loading the latest catch…</p>
          </CardContent>
        </Card>
      </section>
    );
  }

  if (!newestSpider) return null;

  const ownerName = ownerProfile?.display_name || `User ${newestSpider.owner_id.slice(0, 8)}`;

  return (
    <section className="mb-8 sm:mb-10">
      <SpotlightHeading />
      <Card
        className="cursor-pointer overflow-hidden transition-shadow hover:shadow-md"
        onClick={() => setIsModalOpen(true)}
      >
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col items-center gap-5 text-center sm:grid sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:gap-6 sm:text-left">
            <SpiderPhoto
              src={newestSpider.image_url}
              alt={newestSpider.nickname}
              rarity={newestSpider.rarity}
              className="h-28 w-28 rounded-2xl sm:h-24 sm:w-24"
            />

            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h3 className="font-display text-xl uppercase tracking-wide">{newestSpider.nickname}</h3>
                <RarityBadge rarity={newestSpider.rarity} />
              </div>
              <p className="species-name">{newestSpider.species}</p>
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                <span className="text-xs text-muted-foreground">Caught by</span>
                {ownerProfile?.avatar_url && (
                  <img src={ownerProfile.avatar_url} alt="" className="h-5 w-5 rounded-full object-cover" />
                )}
                <ClickableUsername
                  userId={newestSpider.owner_id}
                  displayName={ownerName}
                  variant="ghost"
                  className="h-auto p-0 text-sm font-semibold hover:text-primary"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Joined {new Date(newestSpider.created_at).toLocaleDateString()}
              </p>
              <div onClick={(e) => e.stopPropagation()} className="w-full pt-1 sm:max-w-xs">
                <InstantBattleButton
                  opponentSpiderId={newestSpider.id}
                  opponentUserId={newestSpider.owner_id}
                  size="default"
                  variant="default"
                  className="w-full"
                  label="Battle this spider"
                />
              </div>
            </div>

            <div className="w-full border-t border-border pt-4 sm:w-auto sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
              <PowerScoreArc score={newestSpider.power_score} size="medium" />
            </div>
          </div>
        </CardContent>
      </Card>

      <SpiderDetailsModal
        spider={newestSpider}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </section>
  );
};

export default NewSpiderSpotlight;
