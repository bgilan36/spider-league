import { kindName } from "../../supabase/functions/_shared/kind-name.ts";
export { kindName };

/**
 * Species are stored as "Scientific name (Common name)". People read the common
 * name first, so split the two. Older rows carry "(species unconfirmed)" or a bare name.
 */
export function splitSpecies(label) {
  const raw = String(label ?? "").trim();
  if (!raw || /^unverified|^unidentified/i.test(raw)) return { common: "Not identified yet", scientific: "", level: "unknown" };
  const unconfirmed = /species unconfirmed/i.test(raw);
  const cleaned = raw.replace(/\s*\(species unconfirmed\)/i, "").trim();
  const m = cleaned.match(/^([^(]+?)\s*\((.+)\)$/);
  const looksLatin = (s) => /^[A-Z][a-z]+(\s(sp\.|spp\.|family|[a-z-]{3,}))?$/.test(s) && (/idae\b/.test(s) || /\ssp\.$/.test(s) || /^[A-Z][a-z]+\s[a-z-]{3,}$/.test(s));
  let common = cleaned, scientific = "";
  if (m) { scientific = m[1].trim(); common = m[2].trim(); }
  if (!common) common = cleaned;
  const level = /idae\b/.test(scientific) ? "family" : /\ssp\.$/.test(scientific) ? "genus" : unconfirmed ? "family" : scientific && looksLatin(scientific) ? "species" : "unknown";
  return { common: kindName(common), scientific: scientific.replace(/\s+family$/i, "").replace(/idae\s+sp\.$/, "idae"), level };
}
