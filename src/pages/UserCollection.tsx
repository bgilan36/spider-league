import TrophyShelf from "@/components/week/TrophyShelf";
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Page, PageTitle } from '@/components/ui/page';
import SpiderTile, { TILE_GRID } from '@/components/visual/SpiderTile';
import ProfileWall from '@/components/ProfileWall';
import ReferralProgressCard from '@/components/ReferralProgressCard';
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
}

const UserCollection: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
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
        .select('display_name, avatar_url')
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

  const name = userProfile?.display_name || "This player";

  return (
    <Page>
      <Helmet>
        <title>{`${name} | Spider League`}</title>
        <meta name="description" content={`${name}'s spiders in Spider League`} />
      </Helmet>
      <PageTitle
        title={
          <span className="flex items-center gap-4">
            {userProfile?.avatar_url ? <img src={userProfile.avatar_url} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" /> : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-secondary text-xl">{name.charAt(0).toUpperCase()}</span>}
            <span className="min-w-0 break-words">{name}</span>
          </span>
        }
        action={user && userId && userId !== user.id ? <Button variant={hasBittenUser ? "secondary" : "outline"} onClick={handleBite} aria-pressed={hasBittenUser}>{hasBittenUser ? "Bitten" : "Bite"}{biteCount > 0 && <span className="font-score text-base">{biteCount}</span>}</Button> : undefined}
      >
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
          {user?.id === userId && <ReferralProgressCard />}
          <ProfileWall profileUserId={userId!} profileDisplayName={name} />
        </div>
      )}
    </Page>
  );
};

export default UserCollection;
