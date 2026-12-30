/**
 * Everyday names and families for spiders our own identifier names.
 * Its label list only guarantees a Latin name: the common names in it are patchy (some are Swedish, some name a whole group).
 * So we use the field guide's name first, then a short list of our own, then the genus or the family.
 */
import refSpecies from "./spider-species.json" with { type: "json" };
import { FAMILY_COMMON, type Rank } from "./species-identification.ts";
import { GENUS_TRAITS } from "./spider-attributes.ts";
import { SPECIES_TRAITS } from "./species-traits.ts";

/** Latin endings differ between lists (canosa, canosus), so they're ignored when names are compared. */
export const stem = (name: string) => name.toLowerCase().trim().replace(/^(\S+ \S+).*$/, "$1").replace(/(us|um|is|er|ra|a|e|i)$/, "");
export const genusOf = (name: string) => name.trim().split(" ")[0];

const PROPER = new Set(["american", "asian", "european", "mediterranean", "african", "australian", "chilean", "hawaiian", "california", "carolina", "florida", "texas", "arizona", "grand", "canyon", "apache", "hentz's", "johnson's", "putnam's", "adanson's", "bennett's", "metaltella"]);
/** "Bold Jumping Spider" becomes "Bold jumping spider", but "Carolina wolf spider" keeps its capital. */
export function plainCase(name: string): string {
  return name.trim().split(" ").map((w, i) => i === 0 || PROPER.has(w.toLowerCase()) ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()).join(" ");
}

const REF = refSpecies as unknown as { scientific_name: string; common_name: string; family: string }[];
const REF_NAME = new Map(REF.map((r) => [stem(r.scientific_name), r]));

const SPECIES_COMMON: Record<string, string> = {
  "Phidippus otiosus": "Canopy jumping spider", "Phidippus cardinalis": "Cardinal jumping spider", "Platycryptus californicus": "California flattened jumping spider",
  "Hentzia mitrata": "White-jawed jumping spider", "Menemerus bivittatus": "Gray wall jumping spider", "Hasarius adansoni": "Adanson's house jumping spider",
  "Colonus sylvanus": "Sylvan jumping spider", "Eris militaris": "Bronze jumping spider", "Naphrys pulex": "Flea jumping spider", "Attulus fasciger": "Asiatic wall jumping spider",
  "Synemosyna formica": "Slender ant-mimic jumping spider", "Steatoda borealis": "Boreal cobweb spider", "Steatoda bipunctata": "Rabbit hutch spider",
  "Argiope appensa": "Hawaiian garden spider", "Argiope florida": "Florida garden spider", "Eriophora ravilla": "Tropical orb weaver", "Neoscona domiciliorum": "Red-femured spotted orb weaver",
  "Araneus bicentenarius": "Giant lichen orb weaver", "Thelacantha brevispina": "Asian spiny-backed orb weaver", "Micrathena mitrata": "White micrathena", "Cyrtophora citricola": "Tropical tent-web spider",
  "Leucauge argyrobapta": "Mabel orchard orb weaver", "Neriene litigiosa": "Sierra dome spider", "Linyphia triangularis": "European hammock spider", "Crossopriza lyoni": "Tailed cellar spider",
  "Eratigena duellica": "Giant house spider", "Badumna longinqua": "Gray house spider", "Herpyllus propinquus": "Western parson spider", "Dolomedes albineus": "White-banded fishing spider",
  "Dolomedes vittatus": "Banded fishing spider", "Tigrosa helluo": "Wetland giant wolf spider", "Tigrosa aspersa": "Tiger wolf spider", "Rabidosa punctulata": "Dotted wolf spider",
  "Oxyopes scalaris": "Western lynx spider", "Misumessus oblongus": "American green crab spider", "Tmarus angulatus": "Tuberculated crab spider", "Oecobius navus": "Wall spider",
  "Aphonopelma anax": "Texas tan tarantula", "Aphonopelma iodius": "Desert tarantula", "Aphonopelma eutylenum": "California ebony tarantula", "Latrodectus hasselti": "Redback spider",
  "Latrodectus katipo": "Katipo spider", "Loxosceles rufescens": "Mediterranean recluse", "Argiope bruennichi": "Wasp spider", "Marpissa muscosa": "Fencepost jumping spider",
  "Nuctenea umbratica": "Walnut orb weaver", "Segestria florentina": "Green-fanged tube web spider", "Atrax robustus": "Sydney funnel-web spider", "Pisaura mirabilis": "European nursery web spider",
};
const BY_STEM = new Map(Object.entries(SPECIES_COMMON).map(([k, v]) => [stem(k), v]));

const GENUS_COMMON: Record<string, string> = {
  Latrodectus: "Widow spider", Loxosceles: "Recluse spider", Steatoda: "False widow", Argiope: "Garden spider", Gasteracantha: "Spiny orb weaver", Micrathena: "Spiny orb weaver",
  Trichonephila: "Golden silk orb weaver", Nephila: "Golden silk orb weaver", Leucauge: "Orchard spider", Dolomedes: "Fishing spider", Sphodros: "Purseweb spider", Cyclosa: "Trashline orb weaver",
  Cheiracanthium: "Yellow sac spider", Phoneutria: "Brazilian wandering spider", Atrax: "Funnel-web spider", Hadronyche: "Funnel-web spider",
};

/** Families our identifier can name that players can't choose by hand. */
const MORE_FAMILIES: Record<string, string> = {
  Oecobiidae: "Wall spider", Euctenizidae: "Trapdoor spider", Cyrtaucheniidae: "Trapdoor spider", Idiopidae: "Trapdoor spider", Migidae: "Tree trapdoor spider", Barychelidae: "Brush-footed trapdoor spider",
  Phrurolithidae: "Guardstone spider", Hahniidae: "Comb-tailed spider", Cybaeidae: "Soft spider", Hypochilidae: "Lampshade spider", Plectreuridae: "Plectreurid spider", Diguetidae: "Desert bush spider",
  Caponiidae: "Lungless spider", Oonopidae: "Goblin spider", Nesticidae: "Cave cobweb spider", Leptonetidae: "Cave spider", Homalonychidae: "Dusty desert spider", Liocranidae: "Spiny-legged sac spider",
  Trechaleidae: "Longlegged water spider", Theridiosomatidae: "Ray spider", Mysmenidae: "Dwarf cobweb spider", Anapidae: "Ground orb weaver", Symphytognathidae: "Dwarf orb weaver",
  Euagridae: "Curtain-web spider", Dipluridae: "Curtain-web spider", Hexathelidae: "Funnel-web spider", Nemesiidae: "Tube trapdoor spider", Prodidomidae: "Long-spinneret ground spider", Zodariidae: "Ant spider",
  Hersiliidae: "Two-tailed spider", Eresidae: "Velvet spider", Titanoecidae: "Rock weaver", Lamponidae: "White-tailed spider", Trochanteriidae: "Flattened bark spider", Zoridae: "Ghost spider",
};
export const familyCommon = (family: string) => FAMILY_COMMON[family] ?? MORE_FAMILIES[family] ?? "Spider";

const GENUS_FAMILY = new Map<string, string>([
  ...Object.entries(SPECIES_TRAITS).filter(([n]) => !/idae\b/.test(n)).map(([n, t]) => [genusOf(n), t[2]] as [string, string]),
  ...Object.entries(GENUS_TRAITS).map(([g, t]) => [g, t.family] as [string, string]),
]);
const RENAMED: Record<string, string> = { Eutichuridae: "Cheiracanthiidae", Tengellidae: "Zoropsidae" };

/** The family the league files a spider under. Lists disagree on a few, such as the golden orb weavers. */
export function familyOf(name: string, given: string): string {
  return GENUS_FAMILY.get(genusOf(name)) ?? RENAMED[given] ?? given;
}
const PARENT: Record<string, string> = { Nephilidae: "Araneidae", Dolomedidae: "Pisauridae", Coelotidae: "Agelenidae", Eutichuridae: "Cheiracanthiidae", Miturgidae: "Cheiracanthiidae", Ctenizidae: "Halonoproctidae", Trachelidae: "Corinnidae" };
/** True when two families are the same, or were until a recent split. */
export const sameFamily = (a: string, b: string) => (PARENT[a] ?? a) === (PARENT[b] ?? b);

/** Our own spelling of a species, when we have a page or attributes for it. */
const SPELLING = new Map(Object.keys(SPECIES_TRAITS).map((n) => [stem(n), n]));
export const spelling = (name: string) => SPELLING.get(stem(name)) ?? name;

/** English, about one kind of spider, and not the name of a whole group. */
const USABLE = /^[A-Za-z][A-Za-z' -]{4,40}\b(spider|weaver|orbweaver|jumper|widow|recluse|tarantula|huntsman|micrathena|combfoot)$/i;

export function commonName(rank: Rank, name: string, family: string, given = ""): string {
  if (rank === "family") return familyCommon(family);
  const genus = genusOf(name);
  const genusName = GENUS_COMMON[genus] ?? (REF_NAME.has(stem(`${genus} sp.`)) ? plainCase(REF_NAME.get(stem(`${genus} sp.`))!.common_name) : "") ?? "";
  if (rank === "species") {
    const ref = REF_NAME.get(stem(name));
    if (ref) return plainCase(ref.common_name);
    const own = BY_STEM.get(stem(name));
    if (own) return own;
    // "Black widow" in the name of a harmless look-alike would mislead.
    if (USABLE.test(given) && !(/widow/i.test(given) && genus !== "Latrodectus") && !/weavers$/i.test(given)) return plainCase(given);
  }
  return genusName || familyCommon(family);
}
