import { LogOut } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { CreateAccountButton, ExitDemoButton } from "@/components/demo/LeaveDemo";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { PROVIDER_NAME, useSignInOptions } from "@/components/auth/providers";
import DownloadMyData from "./DownloadMyData";
import Passkeys from "./Passkeys";
import type { MySettings } from "./useMyProfile";

function Row({ id, title, children, checked, onChange }: { id: string; title: string; children: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-5 py-4">
      <div className="min-w-0"><Label htmlFor={id} className="text-base font-medium">{title}</Label><p id={`${id}-about`} className="mt-0.5 text-sm text-muted-foreground">{children}</p></div>
      <Switch id={id} aria-describedby={`${id}-about`} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/** Each switch saves as soon as it's flipped. */
export default function SettingsTab({ settings, save, onLeave }: { settings: MySettings; save: (change: Partial<MySettings>) => Promise<void>; onLeave: () => void }) {
  const { user, signOut, isDemo } = useAuth();
  const { toast } = useToast();
  const set = (change: Partial<MySettings>) => void save(change).catch(() => toast({ title: "That setting didn't save", description: "Check your connection and try again.", variant: "destructive" }));
  const { passkeys } = useSignInOptions();
  const ways = [...new Set((user?.identities ?? []).map((i) => PROVIDER_NAME[i.provider] ?? i.provider))];
  return (
    <div className="space-y-8">
      <section aria-labelledby="set-email">
        <h3 id="set-email" className="font-semibold">Emails</h3>
        <Row id="weekly_results_email" title="Sunday email" checked={settings.email_communications_enabled && settings.weekly_results_email} onChange={(on) => set(on ? { email_communications_enabled: true, weekly_results_email: true } : { weekly_results_email: false })}>One a week, after the Cup: who won, how yours did, and what's new. Turn it off and we won't email you.</Row>
      </section>
      <section aria-labelledby="set-privacy">
        <h3 id="set-privacy" className="font-semibold">Privacy</h3>
        <Row id="share-spider-locations" title="Show my finds on the league map" checked={settings.share_spider_locations} onChange={(on) => set({ share_spider_locations: on })}>Always shown about half a mile from the real spot. When this is off, none of your finds appear there.</Row>
      </section>
      <section aria-labelledby="set-account">
        <h3 id="set-account" className="font-semibold">Account</h3>
        {!isDemo && <p className="mt-2 break-words text-sm text-muted-foreground"><span className="text-foreground">{user?.email}</span>{ways.length > 0 && <>, logged in with {ways.join(" and ")}</>}. Only you can see this.</p>}
        {passkeys && !isDemo && <Passkeys />}
        {isDemo ? (
          <>
            <p className="mt-2 text-sm text-muted-foreground">You're playing the demo. An account of your own is free, and starts fresh.</p>
            <div className="mt-4 flex flex-wrap gap-3"><CreateAccountButton from="settings" /><ExitDemoButton from="settings"><LogOut />Exit demo</ExitDemoButton></div>
          </>
        ) : <Button variant="outline" className="mt-4 w-full sm:w-auto" onClick={signOut}><LogOut />Log out</Button>}
      </section>
      {!isDemo && (
        <section aria-labelledby="set-data">
          <h3 id="set-data" className="font-semibold">Your data</h3>
          <p className="mt-2 text-sm text-muted-foreground">Everything we keep about you, in one file. Or delete all of it, along with your account.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <DownloadMyData />
            <Button asChild variant="ghost"><Link to="/delete-account" onClick={onLeave}>Delete my account</Link></Button>
          </div>
        </section>
      )}
    </div>
  );
}
