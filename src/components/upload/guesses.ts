/** The kinds a player can guess while we check their photo, with how to spot each and something true about it. */
export interface Guess { id: string; name: string; cue: string; families: string[]; facts: string[] }

export const GUESSES: Guess[] = [
  { id: "orb", name: "Orb weaver", cue: "Round wheel of a web", families: ["Araneidae", "Nephilidae", "Tetragnathidae", "Uloboridae"], facts: [
    "Many orb weavers eat their old web and spin a fresh one, often every night.",
    "A web like that can take less than an hour to build, mostly by touch.",
  ] },
  { id: "jumping", name: "Jumping spider", cue: "Two huge front eyes", families: ["Salticidae"], facts: [
    "A jumping spider sticks down a silk safety line before it leaps.",
    "Those big front eyes work like tiny telescopes, and they see in color.",
  ] },
  { id: "wolf", name: "Wolf spider", cue: "Runs on the ground", families: ["Lycosidae"], facts: [
    "Wolf spider mothers carry their babies around on their backs.",
    "Sweep a flashlight over grass at night and their eyes shine back at you.",
  ] },
  { id: "cellar", name: "Cellar spider", cue: "Very long, thin legs", families: ["Pholcidae"], facts: [
    "Bother a cellar spider and it shakes its web until it's a blur.",
    "Those spindly legs help it catch other spiders, some bigger than itself.",
  ] },
  { id: "cobweb", name: "Cobweb spider", cue: "Messy, tangled web", families: ["Theridiidae"], facts: [
    "That messy web is a trap. Sticky threads snap up when something walks into them.",
    "Common house spiders and black widows both belong to this family.",
  ] },
  { id: "funnel", name: "Funnel weaver", cue: "Flat web with a tunnel", families: ["Agelenidae"], facts: [
    "A funnel weaver's web isn't sticky. It waits in the tunnel and wins on speed.",
    "One footstep on the sheet is enough to bring it running.",
  ] },
];

export const NO_IDEA: Guess = { id: "none", name: "", cue: "", families: [], facts: [
  "Spiders push their legs straight with fluid pressure instead of muscle.",
  "Silk starts out as a liquid and turns solid as the spider pulls it.",
  "Most spiders have eight eyes, and most still can't see very well.",
] };

export const guessedRight = (guess: Guess | null, family?: string) => !!guess && !!family && guess.families.includes(family);
