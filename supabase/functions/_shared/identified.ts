/** Spiders identified after their Cup. Used by the site and by the Sunday email. */
const UNIDENTIFIED = /^(unverified|unidentified)/i;
interface Spider { id: string; nickname: string; species: string }
interface Entrant { id: string; name: string; species: string; spider_id: string | null }
interface Cup { participants: Entrant[] }
interface Fight { spider_a_id: string | null; spider_b_id: string | null; commentary: string | null }

/**
 * A Cup keeps each spider as it was on the day it entered. When we only worked out what it was
 * afterwards, show the name and species it has now. Every other entrant stays exactly as entered.
 */
export function showIdentified<B extends Cup, M extends Fight>(brackets: B[], matches: M[], spiders: Spider[]): { brackets: B[]; matches: M[] } {
  const known = new Map(spiders.filter((s) => s.nickname && s.species && !UNIDENTIFIED.test(s.species)).map((s) => [s.id, s]));
  const renamed = new Map<string, { from: string; to: string }>();
  const nextBrackets = brackets.map((b) => ({
    ...b,
    participants: b.participants.map((p) => {
      const now = UNIDENTIFIED.test(p.species ?? "") && p.spider_id ? known.get(p.spider_id) : undefined;
      if (!now) return p;
      renamed.set(p.id, { from: p.name, to: now.nickname });
      return { ...p, name: now.nickname, species: now.species };
    }),
  }));
  const nextMatches = matches.map((m) => {
    const names = [m.spider_a_id, m.spider_b_id].flatMap((id) => (id && renamed.get(id)) || []);
    return m.commentary && names.length ? { ...m, commentary: names.reduce((text, n) => text.split(n.from).join(n.to), m.commentary) } : m;
  });
  return { brackets: nextBrackets, matches: nextMatches };
}

/** Looks up only the entrants that were unidentified. If that fails, the Cup shows as it was entered. */
export async function withIdentified<B extends Cup, M extends Fight>(db: any, brackets: B[], matches: M[] = []): Promise<{ brackets: B[]; matches: M[] }> {
  const ids = [...new Set(brackets.flatMap((b) => b.participants.flatMap((p) => (p.spider_id && UNIDENTIFIED.test(p.species ?? "") ? [p.spider_id] : []))))];
  if (!ids.length) return { brackets, matches };
  try {
    const { data, error } = await db.from("spiders").select("id, nickname, species").in("id", ids);
    if (error) throw error;
    return showIdentified(brackets, matches, data ?? []);
  } catch (e) {
    console.error("Couldn't check for newly identified spiders", e);
    return { brackets, matches };
  }
}

/** "Black and Yellow Garden Spider" from "Argiope aurantia (Black and Yellow Garden Spider)". Empty while nobody knows what it is. */
export function commonKind(species: string): string {
  const label = species.replace(/\s*\(species unconfirmed\)/i, "").trim();
  const common = label.match(/^[^(]+\((.+)\)$/)?.[1] ?? label;
  if (UNIDENTIFIED.test(common)) return "";
  return (common.charAt(0).toUpperCase() + common.slice(1)).replace(/(spider|weaver|widow|jumper|recluse|tarantula)s$/i, "$1"); // Some older labels are plural.
}
