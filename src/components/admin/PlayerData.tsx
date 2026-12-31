import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { myData, saveCopy } from "@/lib/myData";

interface Player { id: string; email: string; name: string | null; joined: string; admin: boolean; spiders: number; files: number }
const day = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** For players who write in instead of doing it themselves: look them up by email, then delete everything in one step. */
export default function PlayerData() {
  const [email, setEmail] = useState("");
  const [player, setPlayer] = useState<Player | null>(null);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState<"" | "find" | "copy" | "delete">("");
  const [said, setSaid] = useState("");
  const [past, setPast] = useState<{ done_at: string; by_admin: boolean }[] | null>(null);
  const load = () => supabase.from("account_deletions" as any).select("done_at, by_admin").order("done_at", { ascending: false }).limit(1000).then(({ data }) => setPast((data as any) ?? []));
  useEffect(() => { void load(); }, []);

  const run = async (what: "find" | "copy" | "delete") => {
    setBusy(what); setSaid("");
    try {
      if (what === "find") { setPlayer(null); setSure(false); setPlayer((await myData("admin_find", { email })).player); }
      if (what === "copy") saveCopy(await myData("admin_copy", { email: player!.email, user_id: player!.id }), "spider-league-player-data");
      if (what === "delete") {
        const gone = await myData("admin_delete", { email: player!.email, user_id: player!.id });
        setSaid(`Deleted ${player!.email}, with ${many(gone.spiders, "spider")} and ${many(gone.files, "file")}.`);
        setPlayer(null); setEmail(""); setSure(false); void load();
      }
    } catch (e) { setSaid((e as Error).message); }
    setBusy("");
  };

  return (
    <Card>
      <CardHeader><CardTitle>Delete a player's data</CardTitle></CardHeader>
      <CardContent>
        <p className="max-w-[65ch] text-sm text-muted-foreground">Players can do this themselves from their settings, or at spiderleague.app/delete-account. Use this when someone writes in and can't log in. Check that the request came from the address on the account.</p>
        <form onSubmit={(e) => { e.preventDefault(); void run("find"); }} className="mt-4">
          <Label htmlFor="player-email">Email on the account</Label>
          <div className="mt-2 flex flex-wrap gap-2">
            <Input id="player-email" type="email" required value={email} onChange={(e) => { setEmail(e.target.value); setPlayer(null); setSure(false); }} className="min-w-0 max-w-sm flex-1 basis-56" autoComplete="off" />
            <Button type="submit" variant="outline" disabled={!!busy || !email.trim()}>{busy === "find" && <Loader2 className="animate-spin" />}Look up</Button>
          </div>
        </form>
        {player && (
          <div className="mt-5 border-t border-border pt-5">
            <p className="break-words font-semibold">{player.name || "No name"}, {player.email}</p>
            <p className="mt-1 text-sm text-muted-foreground">Joined {day(player.joined)}. {many(player.spiders, "spider")}, {many(player.files, "file")}.</p>
            {player.admin ? <p className="mt-3 text-sm">This is an admin account, so it can't be deleted here.</p> : (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button variant="outline" disabled={!!busy} onClick={() => run("copy")}>{busy === "copy" && <Loader2 className="animate-spin" />}Download a copy</Button>
                {sure ? (
                  <>
                    <Button variant="destructive" disabled={!!busy} onClick={() => run("delete")}>{busy === "delete" && <Loader2 className="animate-spin" />}{busy === "delete" ? "Deleting" : "Yes, delete everything"}</Button>
                    <Button variant="ghost" disabled={!!busy} onClick={() => setSure(false)}>Cancel</Button>
                    <p className="w-full text-sm">This can't be undone.</p>
                  </>
                ) : <Button variant="destructive" disabled={!!busy} onClick={() => setSure(true)}>Delete everything</Button>}
              </div>
            )}
          </div>
        )}
        {said && <p role="status" className="mt-4 text-sm font-medium">{said}</p>}
        {!!past?.length && <p className="mt-5 text-sm text-muted-foreground">{many(past.length, "account")} deleted so far, {past.filter((x) => !x.by_admin).length} by the players themselves. The last was {day(past[0].done_at)}.</p>}
      </CardContent>
    </Card>
  );
}
