/**
 * Every tunable value for the weekly tournament loop.
 * Imported by the edge functions AND the web app (via @tournament-config),
 * so copy and server behaviour never disagree.
 */
export const TOURNAMENT = {
  /** Pods are paused. */
  PODS_ENABLED: false,
  /** The old turn-based battles are retired. Weekday sparring (the `spar` function) replaced them. */
  DIRECT_BATTLES_ENABLED: false,
  TIMEZONE: "America/Los_Angeles",
  /** Week opens Monday 00:00 local time. */
  WEEK_START_DOW: 1,
  /** Entries lock Sunday at this local hour. */
  LOCK_DOW: 0,
  LOCK_HOUR: 17,
  LOCK_LABEL: "Sunday at 5pm PT",

  MAX_ENTRIES_PER_USER: 3,
  /** Players who are around but have no new catch are represented by an older spider, at this share of its strength. */
  OLDER_SPIDERS: true,
  VETERAN_MULTIPLIER: 0.85,

  MIN_POD_BRACKET: 8,
  MIN_GLOBAL_BRACKET: 16,
  /** Pods smaller than this many real entries are skipped entirely. */
  MIN_REAL_POD_ENTRIES: 2,

  WILD_STAT_PERCENTILE_LOW: 0.25,
  WILD_STAT_PERCENTILE_HIGH: 0.6,
  /** Use all-time uploads for Wild stats when a week has fewer real entries than this. */
  WILD_MIN_REAL_SAMPLE: 5,

  ROUNDS_PER_MATCH: 3,
  ROUNDS_TO_WIN: 2,
  /** Round strength = blend of attribute and Power Score. */
  ATTRIBUTE_WEIGHT: 0.5,
  POWER_WEIGHT: 0.5,
  /** Round win probability exponent: a^k / (a^k + b^k). */
  WIN_EXPONENT: 3,

  /** Large brackets show my path plus this round size onward. */
  FOCUS_FROM_ROUND_OF: 16,
  /** Results reveal playback speed per round (ms). Cinematic: each round gets a title card first. */
  REVEAL_MS_PER_ROUND: 2600,

  POINTS_PER_MATCH_WIN: 1,
  POINTS_POD_CHAMPION: 3,

  /** The Sunday email goes only to players active within this many days. */
  RESULTS_ACTIVE_DAYS: 90,
  /** The first Cup that gets a Sunday email. January 3 belongs to the relaunch email alone. */
  RESULTS_EMAIL_FROM: "2027-01-10T00:00:00-08:00",
  /** Resend's free plan stops at 100 a day. This counts everything we send in any 24 hours and leaves a little room. */
  EMAIL_DAILY_LIMIT: 90,
  /** The one relaunch email. Sent in the evenings, Pacific time, until everyone has had it. */
  RELAUNCH: { ID: "relaunch-2027-01", FROM: "2027-01-03T17:30:00-08:00", HOURS: [17, 21] },

  /** Lovable AI model used for final recaps. */
  RECAP_MODEL: "google/gemini-3.8-flash",

  EMAIL_FROM: "Spider League <hello@spiderleague.app>",
  EMAIL_REPLY_TO: "hello@spiderleague.app",
  SITE_URL: "https://spiderleague.app",
  /** Part of the stored champion card's file name. Raise it when the card design changes. */
  CUP_CARD_VERSION: "v3",
} as const;

/** The champion card that link previews show, inside the public `spiders` bucket. */
export const cupCardPath = (weekId: string) => `cup-cards/${weekId}-${TOURNAMENT.CUP_CARD_VERSION}.jpg`;

/**
 * When a week's catches start counting: as soon as the last Cup locks on Sunday, so nothing found on Sunday evening is left out.
 * The database rules (`older_cup_spiders`, `set_my_week_entries`, `set_my_week_veteran`) use the same seven hours.
 */
export const catchesFrom = (week: { starts_at: string }) => new Date(new Date(week.starts_at).getTime() - (24 - TOURNAMENT.LOCK_HOUR) * 3600000).toISOString();

/** Weekday sparring: small, capped gains between Cups. Used by the spar function and the app. */
export const SPARRING = {
  PER_DAY: 3,
  /** A win raises this many attributes by 1: the ones that did the most work in the fight. */
  GAINS_PER_WIN: 2,
  /** For matches played by pages opened before the dice fights shipped. */
  GAIN_PER_ROUND_WON: 1,
  /** Extra point on the hardest-working attribute for beating a clearly stronger spider. */
  TOUGH_BONUS: 1,
  TOUGH_RATIO: 1.08,
  /** An opponent a player picks for themselves has to have at least this share of their spider's Power for a win to earn points. */
  FAIR_RATIO: 0.8,
  MAX_GAIN_PER_WEEK: 6,
  MAX_GAIN_EVER: 18,
} as const;

/**
 * Starter spiders are gifts, not catches — never count as fresh.
 * They are given real species names, so the shared starter photo is what identifies them.
 */
export const STARTER_IMAGE_FILE = "/starter-spider.png";
/** The same rule as a database `like` filter on spiders.image_url. */
export const STARTER_IMAGE_PATTERN = `%${STARTER_IMAGE_FILE}%`;
export const isStarterSpider = (s: { image_url: string | null }) => !!s.image_url?.includes(STARTER_IMAGE_FILE);

export const STAT_KEYS = ["hit_points", "damage", "speed", "defense", "venom", "webcraft"] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export const STAT_LABELS: Record<StatKey, string> = {
  hit_points: "toughness",
  damage: "bite",
  speed: "speed",
  defense: "armor",
  venom: "venom",
  webcraft: "webcraft",
};

/** ~30 common real species used to name Wild Challengers. */
export const WILD_SPECIES = [
  "Orb Weaver", "Jumping Spider", "Wolf Spider", "Cellar Spider", "Crab Spider",
  "Garden Spider", "Funnel Weaver", "Cobweb Spider", "Sheetweb Weaver", "Lynx Spider",
  "Nursery Web Spider", "Fishing Spider", "Ground Spider", "Sac Spider", "Grass Spider",
  "Marbled Orb Weaver", "Spotted Orb Weaver", "Barn Funnel Weaver", "Zebra Jumper", "Bold Jumper",
  "Daring Jumper", "Woodlouse Hunter", "Hobo Spider", "House Spider", "Trashline Orb Weaver",
  "Arrowhead Spider", "Spined Micrathena", "Long-jawed Orb Weaver", "Running Crab Spider", "Lattice Orb Weaver",
] as const;

export const ROUND_NAMES: Record<number, string> = {
  2: "Final",
  4: "Final Four",
  8: "Elite 8",
  16: "Sweet 16",
  32: "Round of 32",
  64: "Round of 64",
};

/** "Final", "Elite 8"... for a round with `remaining` spiders in it. */
export function roundName(remaining: number): string {
  return ROUND_NAMES[remaining] ?? `Round of ${remaining}`;
}
