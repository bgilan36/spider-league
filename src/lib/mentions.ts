/** Names as they're typed after an @: one run of letters, numbers and underscores, so a full name can be tagged. */
export const mentionToken = (name: string) => name.trim().replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_+|_+$/g, "");

const MENTION = /@([\p{L}\p{N}_]+)/gu;

/** Who a message tags, from the names picked while writing it. */
export function mentionedIn(text: string, picked: Map<string, string>): string[] {
  return [...new Set([...text.matchAll(MENTION)].flatMap((m) => picked.get(m[1].toLowerCase()) ?? []))];
}

/** A message in pieces, with each tag shown as the player's real name rather than how it was typed. */
export function splitMentions(text: string, names: Map<string, string>): { text: string; token?: string }[] {
  const parts: { text: string; token?: string }[] = [];
  let last = 0;
  for (const m of text.matchAll(MENTION)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    const token = m[1].toLowerCase();
    parts.push({ text: `@${names.get(token) ?? m[1].replace(/_+/g, " ").trim()}`, token });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
