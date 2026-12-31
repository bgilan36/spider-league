import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import PlayerAvatar from "@/components/PlayerAvatar";
import ActivityTab from "@/components/profile/ActivityTab";
import ProfileTab from "@/components/profile/ProfileTab";
import SettingsTab from "@/components/profile/SettingsTab";
import { useMyProfile } from "@/components/profile/useMyProfile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** The picture in the header, and everything behind it: profile, settings and what other players sent. */
export const UserProfileMenu = () => {
  const { user } = useAuth();
  const { data, isError, refetch, saveProfile, saveSettings } = useMyProfile();
  const [open, setOpen] = useState(false);
  if (!user) return null;
  const close = () => setOpen(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="h-11 w-11 rounded-full p-0" aria-label="My profile and settings"><PlayerAvatar id={user.id} url={data?.profile.avatar_url} className="h-9 w-9" /></Button>
      </DialogTrigger>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()} className="block max-h-[calc(100dvh-1rem)] overflow-y-auto sm:max-w-xl">
        <div className="flex items-center justify-between gap-4 pr-12">
          <DialogTitle className="font-display text-xl font-bold">My profile</DialogTitle>
          <Link to={`/collection/${user.id}`} onClick={close} className="rounded-md text-sm font-medium text-primary hover:underline">See my page</Link>
        </div>
        <DialogDescription className="sr-only">Your picture, name, settings and activity.</DialogDescription>
        <Tabs defaultValue="profile" className="mt-5">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>
          {data ? (
            <>
              <TabsContent value="profile" className="mt-6"><ProfileTab userId={user.id} profile={data.profile} save={saveProfile} /></TabsContent>
              <TabsContent value="settings" className="mt-6"><SettingsTab settings={data.settings} save={saveSettings} onLeave={close} /></TabsContent>
            </>
          ) : (
            <div className="py-12 text-center text-muted-foreground">{isError ? <>Your profile didn't load. <button type="button" className="font-medium text-primary hover:underline" onClick={() => refetch()}>Try again</button></> : "Loading…"}</div>
          )}
          <TabsContent value="activity" className="mt-6"><ActivityTab userId={user.id} onNavigate={close} /></TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
