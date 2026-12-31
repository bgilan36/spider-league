import { Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import PlayerAvatar from "@/components/PlayerAvatar";
import { useMyProfile } from "@/components/profile/useMyProfile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { lazyPage } from "@/lib/lazyPage";

const ProfilePanel = lazyPage(() => import("@/components/profile/ProfilePanel"));

/** The picture in the header, and what's behind it: the player's profile and settings. */
export const UserProfileMenu = () => {
  const { user } = useAuth();
  const { data, isError, refetch, saveProfile, saveSettings } = useMyProfile();
  const [open, setOpen] = useState(false);
  if (!user) return null;
  const close = () => setOpen(false);
  const waiting = <div className="mt-5 space-y-6" role="status" aria-label="Loading your profile"><div className="h-12 animate-pulse rounded-lg bg-card" /><div className="h-24 animate-pulse rounded-lg bg-card" /><div className="h-40 animate-pulse rounded-lg bg-card" /></div>;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="h-11 w-11 rounded-full p-0" aria-label="My profile and settings" onPointerEnter={ProfilePanel.preload}><PlayerAvatar id={user.id} url={data?.profile.avatar_url} className="h-9 w-9" /></Button>
      </DialogTrigger>
      {/* One height for both tabs, so the panel doesn't jump when they switch. */}
      <DialogContent className="block h-[min(46rem,calc(100dvh-1rem))] max-h-none overflow-y-auto sm:max-w-xl">
        <div className="flex items-center justify-between gap-4 pr-12">
          <DialogTitle>My profile</DialogTitle>
          <Link to={`/collection/${user.id}`} onClick={close} className="rounded-md text-sm font-medium text-primary hover:underline">See my page</Link>
        </div>
        <DialogDescription className="sr-only">Your picture, name and settings.</DialogDescription>
        {data ? <Suspense fallback={waiting}><ProfilePanel userId={user.id} data={data} saveProfile={saveProfile} saveSettings={saveSettings} onLeave={close} /></Suspense>
          : isError ? <p className="py-12 text-center text-muted-foreground">Your profile didn't load. <button type="button" className="font-medium text-primary hover:underline" onClick={() => refetch()}>Try again</button></p>
          : waiting}
      </DialogContent>
    </Dialog>
  );
};
