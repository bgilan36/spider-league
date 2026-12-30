/** Spider pictures anyone can use. The eyes match each family's real arrangement. Drawings are in docs/avatars. */
export const AVATARS = [
  { id: "jumper", name: "Jumping spider" }, { id: "wolf", name: "Wolf spider" }, { id: "weaver", name: "Garden orb weaver" }, { id: "widow", name: "Black widow" },
  { id: "ogre", name: "Ogre-faced spider" }, { id: "crab", name: "Crab spider" }, { id: "tarantula", name: "Tarantula" }, { id: "peacock", name: "Peacock spider" },
] as const;

const SITE = /^https:\/\/(?:www\.)?spiderleague\.app(?=\/avatars\/)/;
/** Saved with the full address, so the picture also works outside the website. */
export const avatarUrl = (id: string) => `https://spiderleague.app/avatars/${id}.webp`;
/** What to load on this page: our own pictures come from wherever the site is running. */
export const avatarSrc = (url: string) => url.replace(SITE, "");

/** The same player always gets the same spider until they choose a picture. */
export function defaultAvatar(userId: string): string {
  let n = 0;
  for (const c of userId) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return `/avatars/${AVATARS[n % AVATARS.length].id}.webp`;
}
