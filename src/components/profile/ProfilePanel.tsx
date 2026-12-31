import ProfileTab from "@/components/profile/ProfileTab";
import SettingsTab from "@/components/profile/SettingsTab";
import type { useMyProfile } from "@/components/profile/useMyProfile";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Mine = ReturnType<typeof useMyProfile>;

/** Behind the picture in the header. Fetched when it's opened, because choosing a picture brings the photo cropper with it. */
export default function ProfilePanel({ userId, data, saveProfile, saveSettings, onLeave }: { userId: string; data: NonNullable<Mine["data"]>; saveProfile: Mine["saveProfile"]; saveSettings: Mine["saveSettings"]; onLeave: () => void }) {
  return (
    <Tabs defaultValue="profile" className="mt-5">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="profile">Profile</TabsTrigger>
        <TabsTrigger value="settings">Settings</TabsTrigger>
      </TabsList>
      <TabsContent value="profile" className="mt-6"><ProfileTab userId={userId} profile={data.profile} save={saveProfile} /></TabsContent>
      <TabsContent value="settings" className="mt-6"><SettingsTab settings={data.settings} save={saveSettings} onLeave={onLeave} /></TabsContent>
    </Tabs>
  );
}
