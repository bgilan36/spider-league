import TrophyShelf from "@/components/week/TrophyShelf";
import React, { useState, useEffect } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Page, PageTitle } from '@/components/ui/page';
import SpiderTile, { TILE_GRID } from '@/components/visual/SpiderTile';
import ProfileWall from '@/components/ProfileWall';
import PlayerAvatar from "@/components/PlayerAvatar";
import SiteFooter from "@/components/SiteFooter";
import InviteCard from '@/components/InviteCard';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/hooks/use-toast';

interface Spider {
  id: string;
  nickname: string;
  species: string;
  image_url: string;
  rarity: 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY' | 'UNCOMMON';
  hit_points: number;
  damage: number;
  speed: number;
  defense: number;
  venom: number;
  webcraft: number;
  power_score: number;
}

interface UserProfile {
  display_name: string;
  avatar_url?: string;
  bio?: string | null;
}

const UserCollection: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const location = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [spiders, setSpiders] = useState<Spider[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [biteCount, setBiteCount] = useState(0);
  const [hasBittenUser, setHasBittenUser] = useState(false);

  useEffect(() => {
    if (userId) {
      fetchUserCollection();
      if (user && userId !== user.id) {
        fetchBites();
      }
    }
  }, [userId, user]);

  const fetchUserCollection = async () => {
    try {
      // Fetch user profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('display_name, avatar_url, bio')
        .eq('id', userId)
        .single();
      
      setUserProfile(profileData);

      // Fetch user's approved spiders
      const { data: spiderData } = await supabase
        .from('spiders')
        .select('*')
        .eq('owner_id', userId)
        .eq('is_approved', true)
        .order('created_at', { ascending: false });

      setSpiders(spiderData || []);
    } catch (error) {
      console.error('Error fetching user collection:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchBites = async () => {
    if (!user || !userId) return;

    try {
      // Get total bite count for this user
      const { count } = await supabase
        .from('pokes')
        .select('*', { count: 'exact', head: true })
        .eq('poked_user_id', userId);
      
      setBiteCount(count || 0);

      // Check if current user has bitten this user
      if (user) {
        const { data } = await supabase
          .from('pokes')
          .select('id')
          .eq('poker_user_id', user.id)
          .eq('poked_user_id', userId)
          .maybeSingle();
        
        setHasBittenUser(!!data);
      }
    } catch (error) {
      console.error('Error fetching bites:', error);
    }
  };

  const handleBite = async () => {
    if (!user || !userId) return;

    try {
      if (hasBittenUser) {
        // Remove bite
        const { error } = await supabase
          .from('pokes')
          .delete()
          .eq('poker_user_id', user.id)
          .eq('poked_user_id', userId);

        if (error) throw error;

        setHasBittenUser(false);
        setBiteCount(prev => Math.max(0, prev - 1));
        toast({
          title: "Bite taken back"
        });
      } else {
        // Add bite
        const { error } = await supabase
          .from('pokes')
          .insert({
            poker_user_id: user.id,
            poked_user_id: userId
          });

        if (error) throw error;

        setHasBittenUser(true);
        setBiteCount(prev => prev + 1);
        toast({
          title: "Bitten"
        });
      }
    } catch (error: any) {
      toast({
        title: "That bite didn't land",
        description: "Try again in a moment.",
        variant: "destructive"
      });
    }
  };

  // Profiles are only readable once you're signed in, so a visitor sees the name that was on the link.
  const name = userProfile?.display_name || (location.state as { playerName?: string } | null)?.playerName || "This player";

  return (
    <>
    <Page>
      <Helmet>
        <title>{`${name} | Spider League`}</title>
        <meta name="description" content={`${name}'s spiders in Spider League`} />
        <meta name="robots" content="noindex" />
      </Helmet>
      <PageTitle
        title={
          <span className="flex items-center gap-4">
            <PlayerAvatar id={userId ?? ""} url={userProfile?.avatar_url} className="h-16 w-16 sm:h-20 sm:w-20" />
            <span className="min-w-0 break-words">{name}</span>
          </span>
        }
        action={user && userId && userId !== user.id ? <Button variant={hasBittenUser ? "secondary" : "outline"} onClick={handleBite} aria-pressed={hasBittenUser}>{hasBittenUser ? "Bitten" : "Bite"}{biteCount > 0 && <span className="font-score text-base">{biteCount}</span>}</Button> : undefined}
      >
        {userProfile?.bio && <span className="block break-words text-foreground">{userProfile.bio}</span>}
        {!loading && <>{spiders.length} spider{spiders.length === 1 ? "" : "s"} caught</>}
      </PageTitle>
      {userId && <div className="mb-10 empty:hidden"><TrophyShelf userId={userId} /></div>}
      {loading ? (
        <div className={TILE_GRID} role="status" aria-label="Loading spiders">{Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-card" />)}</div>
      ) : spiders.length === 0 ? (
        <p className="rounded-xl border border-dashed border-input p-8 text-center text-muted-foreground">No spiders caught yet.</p>
      ) : (
        <div className={TILE_GRID}>{spiders.map((s) => <SpiderTile key={s.id} spider={s} />)}</div>
      )}
      {!loading && (
        <div className="mx-auto mt-16 max-w-3xl space-y-6">
          {user?.id === userId && <InviteCard />}
          <ProfileWall profileUserId={userId!} profileDisplayName={name} />
        </div>
      )}
    </Page>
    <SiteFooter />
    </>
  );
};

export default UserCollection;
