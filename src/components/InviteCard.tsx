import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import ShareButton from "@/components/share/ShareButton";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as any;

/** Bring a friend in. Shows how many have joined, and promises nothing it can't deliver. */
export default function InviteCard() {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["invite", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [{ data: progress }, { data: spiders }] = await Promise.all([
        db.rpc("get_referral_progress", { p_user_id: user!.id }),
        db.from("spiders").select("id, nickname, species, image_url, power_score").eq("owner_id", user!.id).eq("is_approved", true).order("power_score", { ascending: false }).limit(3),
      ]);
      return { joined: Number(progress?.qualified_count ?? 0) + Number(progress?.pending_count ?? 0), spiders: spiders ?? [] };
    },
  });
  if (!user) return null;
  const joined = data?.joined ?? 0;
  return (
    <section aria-labelledby="invite-title" className="flex flex-col items-start justify-between gap-5 rounded-2xl bg-card p-6 sm:flex-row sm:items-center">
      <div>
        <h2 id="invite-title" className="text-lg font-semibold">Invite a friend</h2>
        <p className="mt-1 text-muted-foreground">{joined ? `${joined} ${joined === 1 ? "friend has" : "friends have"} joined from your links.` : "The Cup is better against people you know. Send them your link."}</p>
      </div>
      <ShareButton variant="default" label="Send an invite" moment={{ kind: "invite", spiders: data?.spiders ?? [] }} />
    </section>
  );
}
