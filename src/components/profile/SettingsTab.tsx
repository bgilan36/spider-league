import { LogOut } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { CreateAccountButton, ExitDemoButton } from "@/components/demo/LeaveDemo";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { PROVIDER_NAME, useSignInOptions } from "@/components/auth/providers";
import Passkeys from "./Passkeys";
import type { MySettings } from "./useMyProfile";

const EMAILS = [
  ["friday_reminder_email", "Friday reminder", "Sent on Friday morning, only if you haven't caught a spider that week."],
  ["weekly_results_email", "Sunday results", "How your spiders did and a link to watch the Cup."],
] as const;

function Row({ id, title, children, checked, onChange }: { id: string; title: string; children: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-5 py-4">
      <div className="min-w-0"><Label htmlFor={id} className="text-base font-medium">{title}</Label><p id={`${id}-about`} className="mt-0.5 text-sm text-muted-foreground">{children}</p></div>
      <Switch id={id} aria-describedby={`${id}-about`} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/** Each switch saves as soon as it's flipped. */
export default function SettingsTab({ settings, save }: { settings: MySettings; save: (change: Partial<MySettings>) => Promise<void> }) {
  const { user, signOut, isDemo } = useAuth();
  const { toast } = useToast();
  const set = (change: Partial<MySettings>) => void save(change).catch(() => toast({ title: "That setting didn't save", description: "Check your connection and try again.", variant: "destructive" }));
  const { passkeys } = useSignInOptions();
  const ways = [...new Set((user?.identities ?? []).map((i) => PROVIDER_NAME[i.provider] ?? i.provider))];
  return (
    <div className="space-y-8">
      <section aria-labelledby="set-email">
        <h3 id="set-email" className="font-semibold">Emails</h3>
        <div className="divide-y divide-border">
          {/* Two emails exist, so there are two switches. Turning one on also clears an older "no email at all" setting. */}
          {EMAILS.map(([key, title, about]) => (
            <Row key={key} id={key} title={title} checked={settings.email_communications_enabled && settings[key]} onChange={(on) => {
              if (!on || settings.email_communications_enabled) { set({ [key]: on }); return; }
              // Coming back from no email at all: switch on only the one they asked for.
              const other = key === "friday_reminder_email" ? "weekly_results_email" : "friday_reminder_email";
              set({ email_communications_enabled: true, [key]: true, [other]: false });
            }}>{about}</Row>
          ))}
        </div>
      </section>
      <section aria-labelledby="set-privacy">
        <h3 id="set-privacy" className="font-semibold">Privacy</h3>
        <Row id="share-spider-locations" title="Show my finds on the league map" checked={settings.share_spider_locations} onChange={(on) => set({ share_spider_locations: on })}>Always blurred to about a kilometer. When this is off, none of your finds appear there.</Row>
      </section>
      <section aria-labelledby="set-account">
        <h3 id="set-account" className="font-semibold">Account</h3>
        {!isDemo && <p className="mt-2 break-words text-sm text-muted-foreground"><span className="text-foreground">{user?.email}</span>{ways.length > 0 && <>, signed in with {ways.join(" and ")}</>}. Only you can see this.</p>}
        {passkeys && !isDemo && <Passkeys />}
        {isDemo ? (
          <>
            <p className="mt-2 text-sm text-muted-foreground">You're playing the demo. An account of your own is free, and starts fresh.</p>
            <div className="mt-4 flex flex-wrap gap-3"><CreateAccountButton from="settings" /><ExitDemoButton from="settings"><LogOut />Exit demo</ExitDemoButton></div>
          </>
        ) : <Button variant="outline" className="mt-4 w-full sm:w-auto" onClick={signOut}><LogOut />Sign out</Button>}
      </section>
    </div>
  );
}
