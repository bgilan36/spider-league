import { useEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Check, Crop, Images, Loader2, LocateFixed, ShieldAlert, X } from "lucide-react";
import LogInFirst from "@/components/auth/LogInFirst";
import SpiderImageCropper from "@/components/SpiderImageCropper";
import SpiderLogoLoader from "@/components/SpiderLogoLoader";
import CatchReveal, { type Catch } from "@/components/dex/CatchReveal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Page, PageTitle } from "@/components/ui/page";
import Pick from "@/components/ui/pick";
import { useToast } from "@/components/ui/use-toast";
import PowerLabel from "@/components/visual/PowerLabel";
import RarityBadge from "@/components/visual/RarityBadge";
import StatBar from "@/components/visual/StatBar";
import { addSpider, identify, IdentifyError, KINDS, SaveError, statsFor, wakeIdentifier, type Identification, type Match } from "@/components/upload/identify";
import GuessWhileWaiting, { NO_PROGRESS, type WaitProgress } from "@/components/upload/GuessWhileWaiting";
import { guessedRight, type Guess } from "@/components/upload/guesses";
import { ensureJpeg, toDataUrl } from "@/components/upload/photo";
import SpinningWeb from "@/components/upload/SpinningWeb";
import { useCatchLocation } from "@/components/upload/useCatchLocation";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { makeSmall, smallName } from "@/lib/smallPhoto";
import { kindName, splitSpecies } from "@/lib/species.js";
import { isEntered, logEvent, sha256Hex } from "@/lib/tournament";
import { cn } from "@/lib/utils";

type Stage = "empty" | "looking" | "found" | "failed" | "manual";

const PLACES = [
  ["Indoors", "High corners in the basement, garage and laundry room, window frames, and behind furniture that never moves."],
  ["Outside after dark", "Around a porch light, along railings and under the eaves."],
  ["With a flashlight", "Hold it up beside your eyes and sweep the grass. A wolf spider's eyes shine back."],
];
const TIPS = [
  ["Fill the frame", "Get as close as you comfortably can, then crop in."],
  ["Show its back", "The pattern on top is usually what gives it away."],
  ["Hold still", "A sharp photo beats a close one."],
];

function certainty(id: Identification, m: Match): string {
  if (m.level === "family") return "We can tell the family from this photo, not the exact species.";
  if (m.level === "genus") return "We can tell the genus from this photo, not the exact species.";
  if (id.agreement === "both") return id.quality === "low" || id.quality === "medium" ? "Two separate checks agree, but the photo leaves some doubt." : "Two separate checks agree.";
  return id.quality === "very_high" || id.quality === "high" ? "We're fairly sure." : "This is our best guess.";
}

/** Only for players. Anyone else is asked to log in first, before they spend time on a photo. */
export default function SpiderUpload() {
  const { user, loading } = useAuth();
  if (loading) return <div className="grid min-h-[60vh] place-items-center"><SpiderLogoLoader /></div>;
  if (!user) return <LogInFirst title="Upload a spider">Log in and you'll come straight back here. Only want to know what a spider is? <Link to="/identify" className="font-medium text-primary hover:underline">Identify it without an account</Link>.</LogInFirst>;
  return <Upload />;
}

function Upload() {
  const { user, isDemo } = useAuth();
  const navigate = useNavigate();
  const route = useLocation();
  const { toast } = useToast();
  const client = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null), camera = useRef<HTMLInputElement>(null), places = useRef<HTMLElement>(null);
  // Some Android phones open their gallery from a file button and never offer the camera, so phones get a button for each.
  const [handheld] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const run = useRef(0);

  const [stage, setStage] = useState<Stage>("empty");
  const [photo, setPhoto] = useState<File | null>(null);
  const [original, setOriginal] = useState<File | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [hash, setHash] = useState("");
  const [found, setFound] = useState<Identification | null>(null);
  const [match, setMatch] = useState<Match | null>(null);
  const [failure, setFailure] = useState<IdentifyError | null>(null);
  const [nickname, setNickname] = useState("");
  const [guess, setGuess] = useState<Guess | null>(null);
  const [progress, setProgress] = useState<WaitProgress>(NO_PROGRESS);
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [caught, setCaught] = useState<Catch | null>(null);
  const place = useCatchLocation(photo);

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  const signedIn = !!user;
  useEffect(() => { if (signedIn) wakeIdentifier(); }, [signedIn]);
  useEffect(() => { if (route.hash === "#where") places.current?.scrollIntoView({ block: "start" }); }, [route.hash]);

  const look = async (file: File, seed: string) => {
    const id = ++run.current;
    setStage("looking"); setFailure(null); setFound(null); setMatch(null); setGuess(null); setProgress(NO_PROGRESS);
    const started = performance.now();
    try {
      const where = place.latitude !== null && place.longitude !== null ? { latitude: place.latitude, longitude: place.longitude, name: place.locationName || undefined } : place.locationName ? { name: place.locationName } : null;
      const result = await identify(await toDataUrl(file), seed, where, (step) => {
        if (id !== run.current) return;
        setProgress((p) => step.stage === "clues" ? { ...p, clues: step.clues } : step.stage === "second_opinion" ? { ...p, secondOpinion: true } : { ...p, tieBreak: true });
      });
      if (id !== run.current) return;
      setFound(result); setMatch(result.matches[0]); setNickname((n) => n || result.nickname); setStage("found");
      logEvent("identified", { level: result.tier, sure: result.quality, seconds: Math.round((performance.now() - started) / 1000) });
      window.__lovableEvents?.track?.("project.identification_succeeded", { account_type: isDemo ? "demo" : "real", source: "server", tier: result.tier, confidence_bucket: result.quality, seconds: Math.round((performance.now() - started) / 1000) });
    } catch (e) {
      if (id !== run.current) return;
      const err = e instanceof IdentifyError ? e : new IdentifyError("We couldn't read that photo. Try another one.", "OTHER");
      setFailure(err); setStage("failed");
      logEvent("identify_failed", { reason: err.code.toLowerCase(), seconds: Math.round((performance.now() - started) / 1000) });
      window.__lovableEvents?.track?.("project.identification_failed", { account_type: isDemo ? "demo" : "real", reason: err.code.toLowerCase() });
    }
  };

  const usePhoto = async (file: File) => {
    setCropFile(null); setPhoto(file); setPreviewUrl(URL.createObjectURL(file)); setNickname("");
    const h = await sha256Hex(file).catch(() => crypto.randomUUID());
    setHash(h);
    void look(file, h);
  };

  const openFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/") && !/\.(heic|heif)$/i.test(file.name)) { toast({ title: "That isn't a photo", description: "Choose an image file.", variant: "destructive" }); return; }
    setOpening(true);
    try {
      const ready = await ensureJpeg(file);
      setOriginal(ready); setCropFile(ready);
    } catch (e) { toast({ title: "That photo didn't open", description: (e as Error).message, variant: "destructive" }); return; } finally { setOpening(false); }
    logEvent("photo_chosen");
    window.__lovableEvents?.track?.("project.photo_selected", { account_type: isDemo ? "demo" : "real" });
  };

  // A photo handed over from another page goes straight to cropping.
  useEffect(() => {
    const incoming = (route.state as { photoToCrop?: unknown } | null)?.photoToCrop;
    if (!(incoming instanceof File)) return;
    navigate(route.pathname, { replace: true, state: null });
    void openFile(incoming);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.state]);

  const choose = (m: Match) => {
    if (m === match) return;
    setMatch(m);
  };
  const chooseKind = (label: string) => setMatch(label ? { species: label, confidence: 0, attributes: statsFor(label, hash) } : null);

  const stats = match?.attributes ?? null;
  const name = useMemo(() => splitSpecies(match?.species), [match]);
  const danger = match?.dangerLevel === "high" || match?.dangerLevel === "extreme" || match?.dangerLevel === "moderate";

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo || !match || !stats || !nickname.trim() || saving) return;
    setSaving(true);
    try {
      const { data: { user: me } } = await supabase.auth.getUser();
      if (!me) { toast({ title: "You're logged out", description: "Log in again, then add your spider.", variant: "destructive" }); return; }
      const ext = photo.name.match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase() ?? "jpg";
      const path = `${me.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("spiders").upload(path, photo);
      if (upErr) throw upErr;
      // For everywhere it's shown small. Nobody waits for it, and the photo itself stands in if it never arrives.
      void makeSmall(photo).then((small) => supabase.storage.from("spiders").upload(smallName(path), small, { contentType: "image/jpeg", cacheControl: "31536000" })).catch(() => {});
      const { spider: row, new_species } = await addSpider({
        find_id: stage === "manual" ? failure?.findId : found?.findId,
        ...(stage === "manual" ? { kind: match.species } : { choice: found!.matches.indexOf(match) }),
        nickname: nickname.trim(), photo: path,
        place: { latitude: place.latitude, longitude: place.longitude, name: place.locationName, accuracy: place.locationAccuracy },
      });
      const { rarity, power_score } = row;

      logEvent("spider_uploaded", { spider_id: row.id, power: power_score });
      const account = isDemo ? "demo" : "real";
      window.__lovableEvents?.track?.("project.spider_saved", { account_type: account, rarity, analysis_source: stage === "manual" ? "manual" : "server", has_location: place.latitude !== null });
      if (!isDemo) window.__lovableEvents?.track?.("project.cup_entered", { account_type: "real", entry_count: 1, entry_mode: "auto_on_save", week_type: "real" });

      // None of these should lose the player their spider.
      if (found && match) {
        void supabase.from("species_id_feedback").insert({
          user_id: me.id, predicted_species: found.matches[0].species, predicted_confidence: found.matches[0].confidence, tier_used: found.tier,
          candidates: found.matches.map((m) => ({ species: m.species, confidence: m.confidence })), confirmed_species: match.species, is_correct: match.species === found.matches[0].species,
        } as any).then(({ error }) => error && console.warn("Feedback not saved", error.message));
      }
      if (place.latitude !== null) await supabase.from("profile_settings").upsert({ id: me.id, share_spider_locations: true }, { onConflict: "id" });

      const inCup = !isDemo && (await isEntered(me.id, row.id).catch(() => false));
      setCaught({ spider: row, inCup, newKind: new_species ?? undefined });
      // So the next page already has it.
      void client.invalidateQueries({ refetchType: "all", predicate: (q) => ["this-week", "my-spiders", "new-catches", "leaderboard", "spar", "sightings", "guide-catches", "league-catches", "picture-spiders", "live-global-bracket", "cup-field"].includes(String(q.queryKey[0])) });
    } catch (err) {
      console.error("Upload error:", err);
      if (err instanceof SaveError && err.code === "LOOK_AGAIN") { toast({ title: "One more look", description: err.message }); void look(photo, hash); return; }
      if (err instanceof SaveError && err.code === "DUPLICATE_PHOTO") { toast({ title: "We've seen this photo before", description: "It's already in the league. Take a new one of your spider.", variant: "destructive" }); return; }
      toast({ title: "Your spider wasn't saved", description: err instanceof SaveError ? err.message : "Check your connection and try again. Nothing was lost.", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const pick = () => fileInput.current?.click();

  return (
    <Page className="max-w-5xl">
      <Helmet>
        <title>Upload a spider | Spider League</title>
        <meta name="description" content="Upload a photo of a real spider to find out what it is and enter it in the Spider Cup." />
        <meta name="robots" content="noindex" />
      </Helmet>
      <input ref={fileInput} type="file" accept="image/*,.heic,.heif" className="hidden" aria-label="Spider photo" onChange={(e) => { void openFile(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" aria-label="Take a photo of a spider" onChange={(e) => { void openFile(e.target.files?.[0]); e.target.value = ""; }} />

      {stage === "empty" ? (
        <>
          <PageTitle title="Upload a spider">One clear photo of a real spider. We'll work out what it is.</PageTitle>
          {handheld ? (
            <div className="space-y-3">
              <Button type="button" size="lg" className="h-16 w-full text-lg" disabled={opening} onClick={() => camera.current?.click()}><Camera className="!h-6 !w-6" /> Take a photo</Button>
              <Button type="button" size="lg" variant="outline" className="h-16 w-full text-lg" disabled={opening} onClick={pick}>{opening ? <><Loader2 className="!h-6 !w-6 animate-spin" /> Opening your photo</> : <><Images className="!h-6 !w-6" /> Choose a photo</>}</Button>
            </div>
          ) : <button
            type="button"
            onClick={pick}
            disabled={opening}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); void openFile(e.dataTransfer.files?.[0]); }}
            className="grid min-h-72 w-full place-items-center rounded-2xl border-2 border-dashed border-input bg-card p-8 text-center transition-colors enabled:hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-80"
          >
            <span>
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-primary text-primary-foreground">{opening ? <Loader2 className="h-7 w-7 animate-spin" /> : <Camera className="h-7 w-7" />}</span>
              <span className="mt-5 block text-lg font-semibold">{opening ? "Opening your photo" : "Choose a photo"}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{opening ? "This kind takes a few seconds" : "or drop one here"}</span>
            </span>
          </button>}
          <p className="mt-4 text-sm text-muted-foreground">A photo you already have is fine, as long as you took it.</p>
          {([["Where to find one", PLACES], ["For a clear photo", TIPS]] as const).map(([title, rows], i) => (
            <section key={title} ref={i ? undefined : places} aria-labelledby={`tips-${i}`} className="mt-10 scroll-mt-24">
              <h2 id={`tips-${i}`} className="text-lg font-semibold">{title}</h2>
              <ul className="mt-4 grid gap-5 sm:grid-cols-3">{rows.map(([t, d]) => <li key={t}><p className="font-semibold">{t}</p><p className="mt-1 text-sm text-muted-foreground">{d}</p></li>)}</ul>
            </section>
          ))}
          <p className="mt-10 text-sm text-muted-foreground">Keep your distance and never handle a spider for a photo.</p>
        </>
      ) : (
        <form onSubmit={save} className="grid gap-8 md:grid-cols-2 md:gap-12">
          <div className="md:sticky md:top-[var(--page-top,6rem)] md:self-start">
            <div className="relative overflow-hidden rounded-2xl bg-secondary">
              {previewUrl && <img src={previewUrl} alt="Your spider" className={cn("aspect-square w-full object-cover transition-opacity duration-500", stage === "looking" && "opacity-60 max-md:aspect-[4/3]")} />}
              {(stage === "looking" || stage === "found") && <SpinningWeb key={run.current} done={stage === "found"} />}
            </div>
            <div className={cn("mt-3 flex gap-2", stage === "looking" && "max-md:hidden")}>
              <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => setCropFile(original ?? photo)}><Crop />Crop</Button>
              <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={pick}>Use another photo</Button>
            </div>
          </div>

          <div className="min-w-0" aria-live={stage === "looking" ? "off" : "polite"}>
            {stage === "looking" && <GuessWhileWaiting key={run.current} guess={guess} onGuess={setGuess} progress={progress} />}

            {stage === "failed" && failure && (
              <div role="alert">
                <h1 className="font-display text-3xl font-extrabold leading-tight">{failure.code === "NOT_A_SPIDER" ? "We don't see a spider" : failure.code === "UNCLEAR" ? "Too hard to see" : "We couldn't identify it"}</h1>
                <p className="mt-3 leading-relaxed text-muted-foreground">{failure.message}</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  {failure.code === "NOT_A_SPIDER" || failure.code === "UNCLEAR" ? <Button type="button" onClick={pick}>Choose another photo</Button> : <Button type="button" onClick={() => photo && look(photo, hash)}>Try again</Button>}
                  {failure.findId && <Button type="button" variant="outline" onClick={() => { setMatch(null); setStage("manual"); }}>Name the kind myself</Button>}
                </div>
              </div>
            )}

            {(stage === "found" || stage === "manual") && (
              <div className="space-y-8">
                {stage === "manual" ? (
                  <div>
                    <h1 className="font-display text-3xl font-extrabold leading-tight">What kind of spider is it?</h1>
                    <Label htmlFor="kind" className="mt-5 block">Kind</Label>
                    <Pick id="kind" value={match?.species ?? ""} onPick={chooseKind} className="mt-2">
                      <option value="">Choose the closest one</option>
                      {KINDS.map((k) => <option key={k.label} value={k.label}>{kindName(k.name)}</option>)}
                    </Pick>
                    <p className="mt-2 text-sm text-muted-foreground">You can ask us to identify it again later, from its own page.</p>
                  </div>
                ) : match && found && (
                  <div>
                    {guess?.name && <p className={cn("mb-2 font-semibold", guessedRight(guess, match.family) ? "text-success" : "text-muted-foreground")}>{guessedRight(guess, match.family) ? "You called it" : `You said ${guess.name.toLowerCase()}. Not this time.`}</p>}
                    <h1 className="font-display break-words text-3xl font-extrabold leading-tight sm:text-4xl">{name.common}</h1>
                    {name.scientific && <p className="mt-1 text-lg italic text-muted-foreground">{name.scientific}</p>}
                    <p className="mt-3 text-sm font-medium">{certainty(found, match)}</p>
                    {(match.reasoning || found.observed || match.marks) && <p className="mt-1.5 leading-relaxed text-muted-foreground">{match.reasoning || found.observed || `What to look for: ${match.marks}.`}</p>}
                    {danger && <p className="mt-4 flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />{match.harmfulReason || "Its bite can be serious. Keep your distance."}</p>}
                    {found.matches.length > 1 && (
                      <fieldset className="mt-6">
                        <legend className="mb-2 text-sm font-medium">Not quite right?</legend>
                        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                          {found.matches.map((m) => {
                            const s = splitSpecies(m.species), on = m === match;
                            return (
                              <button key={m.species} type="button" aria-pressed={on} onClick={() => choose(m)} className={cn("flex w-full items-center gap-3 px-4 py-3 text-left transition-colors", on ? "bg-primary/10" : "hover:bg-accent")}>
                                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{s.common}</span><span className="block truncate text-sm italic text-muted-foreground">{s.scientific}</span></span>
                                {on && <Check className="h-4 w-4 shrink-0 text-primary" aria-label="Selected" />}
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    )}
                  </div>
                )}

                {stats && (
                  <section aria-labelledby="attrs">
                    <div className="mb-4 flex items-end justify-between gap-3"><div className="flex items-center gap-3"><h2 id="attrs" className="text-lg font-semibold">Attributes</h2><RarityBadge rarity={stats.rarity} /></div><PowerLabel value={stats.power_score} size="lg" /></div>
                    <div className="space-y-3">
                      <StatBar stat="hp" value={stats.hit_points} /><StatBar stat="damage" value={stats.damage} /><StatBar stat="speed" value={stats.speed} />
                      <StatBar stat="defense" value={stats.defense} /><StatBar stat="venom" value={stats.venom} /><StatBar stat="webcraft" value={stats.webcraft} />
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">Based on how this kind of spider is built and hunts.</p>
                  </section>
                )}

                <div>
                  <Label htmlFor="nickname" className="text-base font-semibold">Give it a name</Label>
                  <Input id="nickname" className="mt-2 h-12 text-base" value={nickname} maxLength={40} onChange={(e) => setNickname(e.target.value)} required />
                </div>

                {placeOpen || place.locationName ? (
                  <div>
                    <Label htmlFor="place" className="text-base font-semibold">Where did you find it?</Label>
                    <div className="mt-2 flex gap-2">
                      <Input id="place" className="h-12 min-w-0 flex-1 text-base" placeholder="City or town" value={place.locationName} onChange={(e) => place.setLocationName(e.target.value)} onBlur={() => place.locationName.trim() && place.latitude === null && place.searchCity(place.locationName)} />
                      <Button type="button" variant="outline" size="icon" className="h-12 w-12 shrink-0" aria-label="Use my location" disabled={place.locationLoading} onClick={() => place.useMyLocation()}>{place.locationLoading || place.citySearchLoading ? <Loader2 className="animate-spin" /> : <LocateFixed />}</Button>
                      <Button type="button" variant="ghost" size="icon" className="h-12 w-12 shrink-0" aria-label="Don't add a place" onClick={() => { place.clearLocation(); setPlaceOpen(false); }}><X /></Button>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">Shown on the league map, about half a mile from the real spot.</p>
                  </div>
                ) : <button type="button" onClick={() => setPlaceOpen(true)} className="rounded-md py-2 text-sm font-medium text-primary hover:underline">Add where you found it</button>}

                <Button type="submit" size="lg" className="w-full" disabled={saving || !match || !nickname.trim() || !user}>{saving && <Loader2 className="animate-spin" />}{saving ? "Adding…" : "Add to my spiders"}</Button>
              </div>
            )}
          </div>
        </form>
      )}

      <SpiderImageCropper file={cropFile} onCancel={() => setCropFile(null)} onConfirm={usePhoto} />
      {caught && <CatchReveal {...caught} onClose={() => navigate("/")} />}
    </Page>
  );
}
