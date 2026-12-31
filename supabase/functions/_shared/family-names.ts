import { kindName } from "./kind-name.ts";

/** Everyday names for spider families, one spider at a time. */
export const FAMILY_COMMON: Record<string, string> = {
  Araneidae: "Orb weaver", Nephilidae: "Golden orb weaver", Tetragnathidae: "Long-jawed orb weaver", Uloboridae: "Hackled orb weaver",
  Deinopidae: "Net-casting spider", Theridiidae: "Cobweb spider", Linyphiidae: "Sheetweb weaver", Pholcidae: "Cellar spider",
  Agelenidae: "Funnel weaver", Coelotidae: "Sheetweb spider", Desidae: "Intertidal spider", Amaurobiidae: "Lace weaver", Dictynidae: "Mesh weaver",
  Filistatidae: "Crevice weaver", Segestriidae: "Tube-dwelling spider", Lycosidae: "Wolf spider", Pisauridae: "Nursery web spider",
  Dolomedidae: "Fishing spider", Ctenidae: "Wandering spider", Zoropsidae: "False wolf spider", Miturgidae: "Prowling spider",
  Oxyopidae: "Lynx spider", Sparassidae: "Huntsman spider", Selenopidae: "Wall crab spider", Philodromidae: "Running crab spider",
  Gnaphosidae: "Ground spider", Corinnidae: "Corinnid sac spider", Trachelidae: "Ground sac spider", Clubionidae: "Sac spider",
  Cheiracanthiidae: "Yellow sac spider", Anyphaenidae: "Ghost spider", Thomisidae: "Crab spider", Salticidae: "Jumping spider",
  Dysderidae: "Woodlouse hunter", Scytodidae: "Spitting spider", Mimetidae: "Pirate spider", Sicariidae: "Recluse spider",
  Theraphosidae: "Tarantula", Halonoproctidae: "Trapdoor spider", Ctenizidae: "Trapdoor spider", Antrodiaetidae: "Folding-door spider",
  Atypidae: "Purseweb spider", Atracidae: "Australian funnel-web spider", Actinopodidae: "Mouse spider",
};

/** A family as a group, for lists and headings: "Jumping spiders", "Orbweavers". Falls back to its Latin name. */
export function familyGroup(family: string): string {
  // This one holds the widows, which is what people look for.
  if (family === "Theridiidae") return "Cobweb spiders and widows";
  if (family === "Theridiosomatidae") return "Ray spiders";
  const one = FAMILY_COMMON[family] && kindName(FAMILY_COMMON[family]);
  // "Jumping Spider" on its own, "Jumping spiders" as a group.
  return one ? `${one.charAt(0)}${one.slice(1).toLowerCase()}s` : family;
}
