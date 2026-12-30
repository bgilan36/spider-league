import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import PlayerAvatar from "@/components/PlayerAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import PicturePicker, { type Picture } from "./PicturePicker";
import type { MyProfile } from "./useMyProfile";

const NAME = 30, BIO = 160;

export default function ProfileTab({ userId, profile, save }: { userId: string; profile: MyProfile; save: (p: MyProfile) => Promise<void> }) {
  const { toast } = useToast();
  const [name, setName] = useState(profile.display_name);
  const [bio, setBio] = useState(profile.bio);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const preview = picture ? ("file" in picture ? picture.preview : picture.url) : profile.avatar_url;
  const changed = !!picture || name.trim() !== profile.display_name || bio.trim() !== profile.bio;

  useEffect(() => () => { if (picture && "file" in picture) URL.revokeObjectURL(picture.preview); }, [picture]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) { setError("Use at least two letters, so other players can tell who you are."); return; }
    setError(""); setSaving(true);
    try {
      let url = picture && "url" in picture ? picture.url : profile.avatar_url;
      if (picture && "file" in picture) {
        const path = `avatars/${userId}/${Date.now()}.jpg`;
        const { error } = await supabase.storage.from("spiders").upload(path, picture.file, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (error) throw error;
        url = supabase.storage.from("spiders").getPublicUrl(path).data.publicUrl;
      }
      await save({ display_name: name.trim(), avatar_url: url, bio: bio.trim() });
      // The picture they replaced shouldn't stay online.
      const old = picture && profile.avatar_url?.split(`/spiders/avatars/${userId}/`)[1];
      if (old) void supabase.storage.from("spiders").remove([`avatars/${userId}/${decodeURIComponent(old)}`]);
      setPicture(null); setChoosing(false);
      toast({ title: "Profile saved" });
    } catch (e) {
      console.error("Profile not saved", e);
      setError("Your changes didn't save. Check your connection and try again.");
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="flex items-center gap-5">
        <PlayerAvatar id={userId} url={preview} alt="Your picture" className="h-24 w-24" />
        <div className="min-w-0">
          <p className="font-display truncate text-xl font-bold">{name.trim() || "Your name"}</p>
          <Button type="button" variant="outline" size="sm" className="mt-2" aria-expanded={choosing} onClick={() => setChoosing((v) => !v)}>{choosing ? "Close pictures" : "Change picture"}</Button>
        </div>
      </div>
      {choosing && <div className="rounded-2xl bg-card p-4 sm:p-5"><PicturePicker userId={userId} value={preview} onChange={setPicture} /></div>}

      <div className="space-y-2">
        <Label htmlFor="display-name">Name</Label>
        <Input id="display-name" value={name} maxLength={NAME} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
        <p className="text-sm text-muted-foreground">Other players see this on the leaderboard and in the Cup. A nickname is fine.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="bio" className="flex justify-between"><span>About you</span><span className="font-normal text-muted-foreground">{bio.length}/{BIO}</span></Label>
        <Textarea id="bio" value={bio} maxLength={BIO} rows={3} placeholder="Where you look for spiders, your favorite kind…" className="resize-none" onChange={(e) => setBio(e.target.value)} />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={!changed || saving}>{saving && <Loader2 className="animate-spin" />}Save profile</Button>
    </form>
  );
}
