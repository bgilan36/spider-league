import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { isStarterSpider } from "./tournament-config.ts";

Deno.test("starters are recognised by photo whichever species name they were given", () => {
  assertEquals(isStarterSpider({ image_url: "https://www.spiderleague.app/images/starter-spider.png" }), true);
  assertEquals(isStarterSpider({ image_url: "https://x.supabase.co/storage/v1/object/public/spiders/starter-spider.png" }), true);
});
Deno.test("a player's own photo is a catch", () => {
  assertEquals(isStarterSpider({ image_url: "https://x.supabase.co/storage/v1/object/public/spiders/user-1/1798216105014.jpg" }), false);
  assertEquals(isStarterSpider({ image_url: null }), false);
});
