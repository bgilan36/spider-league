import { Helmet } from "react-helmet-async";
import { useLocation, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import InviteCard from "@/components/InviteCard";
import LoadFailed from "@/components/LoadFailed";
import PlayerAvatar from "@/components/PlayerAvatar";
import ProfileWall from "@/components/ProfileWall";
import SiteFooter from "@/components/SiteFooter";
import JoinCard from "@/components/share/JoinCard";
import { Button } from "@/components/ui/button";
import { Page, PageTitle, StatusPage } from "@/components/ui/page";
import SpiderTile, { TILE_GRID, TileSkeletons } from "@/components/visual/SpiderTile";
import TrophyShelf, { useTrophies } from "@/components/week/TrophyShelf";
import { useAuth } from "@/auth/AuthProvider";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { isStarterSpider } from "@/lib/tournament";

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** A small hello from one player to another. They can take it back. */
function BiteButton({ userId, name }: { userId: string; name: string }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const client = useQueryClient();
  const key = ["bitten", user?.id, userId];
  const { data: bitten = false, isPending } = useQuery({
    enabled: !!user, queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("pokes").select("id").eq("poker_user_id", user!.id).eq("poked_user_id", userId).maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
  if (!user || user.id === userId) return null;
  const bite = async () => {
    client.setQueryData(key, !bitten);
    const { error } = bitten
      ? await supabase.from("pokes").delete().eq("poker_user_id", user.id).eq("poked_user_id", userId)
      : await supabase.from("pokes").insert({ poker_user_id: user.id, poked_user_id: userId });
    if (error) { client.setQueryData(key, bitten); toast({ title: "That bite didn't land", description: "Check your connection and try again.", variant: "destructive" }); return; }
    toast(bitten ? { title: "Bite taken back" } : { title: `You bit ${name}`, description: "They'll see it in their notifications. It's a friendly thing." });
  };
  return <Button variant={bitten ? "secondary" : "outline"} onClick={bite} disabled={isPending} aria-pressed={bitten} title={bitten ? "Take the bite back" : `Say hello to ${name} the way a spider would`}>{bitten ? "Bitten" : "Bite"}</Button>;
}

export default function UserCollection() {
  const { userId = "" } = useParams();
  const { user, loading: authLoading } = useAuth();
  const told = (useLocation().state as { playerName?: string } | null)?.playerName;
  const { data, isPending, isError, refetch } = useQuery({
    enabled: !authLoading, queryKey: ["player", userId, !!user],
    queryFn: async () => {
      const [profile, spiders] = await Promise.all([
        supabase.from("profiles").select("display_name, avatar_url, bio").eq("id", userId).maybeSingle(),
        supabase.from("spiders").select("*").eq("owner_id", userId).eq("is_approved", true).order("created_at", { ascending: false }),
      ]);
      if (profile.error || spiders.error) throw profile.error ?? spiders.error;
      return { profile: profile.data, spiders: spiders.data as any[] };
    },
  });
  const trophies = useTrophies(userId), waiting = isPending || trophies.isPending;
  const spiders = data?.spiders ?? [], own = !!user && user.id === userId;
  // Profiles are only readable once you're logged in, so a visitor sees the name that was on the link.
  const name = data?.profile?.display_name || told || "A player";

  if (data && !data.profile && !spiders.length) return <><Helmet><title>Player not found | Spider League</title><meta name="robots" content="noindex" /></Helmet><StatusPage title="That player isn't here">They may have left the league, or the link may be old.</StatusPage></>;

  return (
    <>
      <Page>
        <Helmet>
          <title>{`${name} | Spider League`}</title>
          <meta name="description" content={`${name}'s spiders in Spider League`} />
          <meta name="robots" content="noindex" />
        </Helmet>
        <PageTitle
          title={<span className="flex items-center gap-4"><PlayerAvatar id={userId} url={data?.profile?.avatar_url} className="h-16 w-16 sm:h-20 sm:w-20" /><span className="min-w-0 break-words">{isPending && !told ? <span className="block h-9 w-44 animate-pulse rounded bg-card" /> : name}</span></span>}
          action={data && <BiteButton userId={userId} name={name} />}
        >
          {data?.profile?.bio && <span className="block break-words text-foreground">{data.profile.bio}</span>}
          {isPending ? <span className="block h-6 w-32 animate-pulse rounded bg-card" /> : data && <>{plural(spiders.filter((x) => !isStarterSpider(x)).length, "spider")} caught</>}
        </PageTitle>
        {!waiting && <div className="mb-10 empty:hidden"><TrophyShelf userId={userId} trophies={trophies.data ?? []} /></div>}
        {waiting ? <TileSkeletons label="Loading spiders" />
          : isError ? <LoadFailed what={told ? `${told}'s spiders` : "This player's spiders"} onRetry={refetch} />
          : !spiders.length ? <p className="rounded-xl border border-dashed border-input p-8 text-center text-muted-foreground">No spiders caught yet.</p>
          : <><h2 className="sr-only">Spiders</h2><div className={TILE_GRID}>{spiders.map((s) => <SpiderTile key={s.id} spider={s} />)}</div></>}
        {data && !waiting && (
          <div className="mt-16 max-w-3xl space-y-12 empty:hidden">
            {own && <InviteCard />}
            <ProfileWall profileUserId={userId} profileDisplayName={name} />
          </div>
        )}
        <div className="mt-16 empty:hidden"><JoinCard title="Catch some of your own" /></div>
      </Page>
      <SiteFooter />
    </>
  );
}
