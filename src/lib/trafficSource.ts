/** Sites worth naming. Anything else is counted under its own address. */
const KNOWN: [RegExp, string][] = [
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, "chatgpt"], [/(^|\.)claude\.ai$/, "claude"], [/(^|\.)perplexity\.ai$/, "perplexity"],
  [/^gemini\.google\.com$/, "gemini"], [/^copilot\.microsoft\.com$/, "copilot"],
  [/(^|\.)google\.[a-z.]+$|quicksearchbox/, "google"], [/(^|\.)bing\.com$/, "bing"], [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)reddit\.com$|^com\.reddit/, "reddit"], [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"], [/(^|\.)(facebook\.com|fb\.com)$/, "facebook"], [/(^|\.)threads\.(net|com)$/, "threads"],
  [/^t\.co$|(^|\.)(twitter|x)\.com$/, "x"], [/(^|\.)discord\.com$/, "discord"], [/(^|\.)inaturalist\.org$/, "inaturalist"],
];
/** Coming back from signing in with one of these isn't a visit from them. */
const SIGN_IN = /^accounts\.google\.com$|supabase\.co$|^appleid\.apple\.com$/;

/** Works out where a visit came from: a tagged link first, then the page that linked here. */
export function sourceOf(url: string, referrer: string, site: string): { source: string; medium?: string; campaign?: string } {
  const q = new URL(url).searchParams, tagged = q.get("utm_source");
  const tidy = (v: string | null) => v?.toLowerCase().slice(0, 60) || undefined;
  if (tagged) {
    const named = KNOWN.find(([re]) => re.test(tagged.toLowerCase()))?.[1];
    return { source: named ?? tidy(tagged)!, ...(q.get("utm_medium") ? { medium: tidy(q.get("utm_medium")) } : {}), ...(q.get("utm_campaign") ? { campaign: tidy(q.get("utm_campaign")) } : {}) };
  }
  let host = "";
  try { host = new URL(referrer).hostname.replace(/^www\./, "").toLowerCase(); } catch { /* no referrer */ }
  if (!host || SIGN_IN.test(host) || host === new URL(site).hostname) return { source: "direct" };
  return { source: KNOWN.find(([re]) => re.test(host))?.[1] ?? host };
}
