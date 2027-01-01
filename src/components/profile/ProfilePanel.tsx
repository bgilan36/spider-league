import { useState } from "react";
import { Coffee } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import TipDialog from "@/components/TipDialog";
import ProfileTab from "@/components/profile/ProfileTab";
import SettingsTab from "@/components/profile/SettingsTab";
import type { useMyProfile } from "@/components/profile/useMyProfile";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Mine = ReturnType<typeof useMyProfile>;

/** Behind the picture in the header. Fetched when it's opened, because choosing a picture brings the photo cropper with it. */
export default function ProfilePanel({ userId, data, saveProfile, saveSettings, onLeave }: { userId: string; data: NonNullable<Mine["data"]>; saveProfile: Mine["saveProfile"]; saveSettings: Mine["saveSettings"]; onLeave: () => void }) {
  const { isDemo } = useAuth();
  const [tip, setTip] = useState(false);
  return (
    <Tabs defaultValue="profile" className="mt-5">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="profile">Profile</TabsTrigger>
        <TabsTrigger value="settings">Settings</TabsTrigger>
      </TabsList>
      <TabsContent value="profile" className="mt-6"><ProfileTab userId={userId} profile={data.profile} save={saveProfile} /></TabsContent>
      <TabsContent value="settings" className="mt-6"><SettingsTab settings={data.settings} save={saveSettings} onLeave={onLeave} /></TabsContent>
      {!isDemo && (
        <p className="mt-8 flex items-center gap-2.5 border-t border-border pt-4 text-sm text-muted-foreground">
          <Coffee aria-hidden className="h-4 w-4 shrink-0" />Enjoying Spider League? <button type="button" className="-my-2 rounded-md py-2 font-medium text-primary hover:underline" onClick={() => setTip(true)}>Tip the team</button>
        </p>
      )}
      <TipDialog open={tip} onOpenChange={setTip} />
    </Tabs>
  );
}
