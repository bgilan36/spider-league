import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";

export interface MyProfile { display_name: string; avatar_url: string | null; bio: string }
export interface MySettings { email_communications_enabled: boolean; weekly_results_email: boolean; friday_reminder_email: boolean; share_spider_locations: boolean }
const db = supabase as any;

/** The signed-in player's own profile and settings, shared by the header and the profile dialog. */
export function useMyProfile() {
  const { user } = useAuth();
  const client = useQueryClient();
  const key = ["my-profile", user?.id];
  const query = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const [p, s] = await Promise.all([
        db.from("profiles").select("display_name, avatar_url, bio").eq("id", user!.id).maybeSingle(),
        db.from("profile_settings").select("email_communications_enabled, share_spider_locations, weekly_results_email, friday_reminder_email").eq("id", user!.id).maybeSingle(),
      ]);
      if (p.error) throw p.error;
      const meta = user!.user_metadata ?? {};
      return {
        profile: { display_name: p.data?.display_name || meta.full_name || meta.name || "", avatar_url: p.data?.avatar_url || meta.avatar_url || meta.picture || null, bio: p.data?.bio ?? "" } as MyProfile,
        settings: { email_communications_enabled: s.data?.email_communications_enabled ?? true, share_spider_locations: s.data?.share_spider_locations ?? false, weekly_results_email: s.data?.weekly_results_email ?? true, friday_reminder_email: s.data?.friday_reminder_email ?? true } as MySettings,
      };
    },
  });
  type Data = NonNullable<typeof query.data>;
  const put = (change: (d: Data) => Data) => client.setQueryData<Data>(key, (d) => (d ? change(d) : d));

  const saveProfile = async (next: MyProfile) => {
    const { data, error } = await db.from("profiles").update({ ...next, bio: next.bio || null }).eq("id", user!.id).select("display_name, avatar_url, bio").single();
    if (error) throw error;
    put((d) => ({ ...d, profile: { display_name: data.display_name ?? "", avatar_url: data.avatar_url, bio: data.bio ?? "" } }));
    // Names and pictures show up on these too.
    void client.invalidateQueries({ predicate: (q) => /leader|board|player/.test(String(q.queryKey[0])) });
  };
  /** Shows the change at once and takes it back if it doesn't save. */
  const saveSettings = async (change: Partial<MySettings>) => {
    const before = query.data!.settings;
    put((d) => ({ ...d, settings: { ...d.settings, ...change } }));
    const { error } = await db.from("profile_settings").upsert({ id: user!.id, ...change }, { onConflict: "id" });
    if (error) { put((d) => ({ ...d, settings: before })); throw error; }
  };
  return { ...query, saveProfile, saveSettings };
}
