/** One a week in the Sunday email, in this order, then round again. Each was checked against the source beside it. */
export const SPIDER_FACTS: { text: string; source: string }[] = [
  { text: "Jumping spiders may dream. In 2022, researchers filmed them twitching and flicking their eyes at night, much as people do in REM sleep.", source: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9388130" },
  { text: "The oldest spider on record lived to 43. She was a trapdoor spider in Western Australia, known to scientists as Number 16, and she kept the same burrow all her life.", source: "https://www.publish.csiro.au/PC/fulltext/PC18015" },
  { text: "Spiders have no muscles for straightening their legs. They pump fluid into them instead, which is why a dead spider curls up.", source: "https://news.rice.edu/news/2022/rice-engineers-get-grip-necrobotic-spiders" },
  { text: "Darwin's bark spider, from Madagascar, hangs its web across rivers. The lines that hold it up can be 82 feet long.", source: "https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0011234" },
  { text: "Black and yellow garden spiders often eat their web and spin a fresh one, sometimes every night.", source: "https://nwf.org/Educational-Resources/Wildlife-Guide/Invertebrates/Yellow-Garden-Spider" },
];
const FIRST = Date.UTC(2026, 11, 28);
export function factFor(week: { starts_at: string }): string {
  const n = Math.max(0, Math.round((new Date(week.starts_at).getTime() - FIRST) / (7 * 86400000)));
  return SPIDER_FACTS[n % SPIDER_FACTS.length].text;
}
