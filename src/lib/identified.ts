import type { Bracket, Match } from "@/lib/tournament";

const UNIDENTIFIED = /^(unverified|unidentified)/i;
interface Spider { id: string; nickname: string; species: string }

/**
 * A Cup keeps each spider as it was on the day it entered. When we only worked out what it was
 * afterwards, show the name and species it has now. Every other entrant stays exactly as entered.
 */
export function showIdentified(brackets: Bracket[], matches: Match[], spiders: Spider[]) {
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
export async function withIdentified(db: any, brackets: Bracket[], matches: Match[] = []) {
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
