import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { alertEmail, alertNewSpider } from "./new-spider-alert.ts";

const spider = { id: "s1", owner_id: "p1", nickname: "Juniper <b>", species: "Steatoda nobilis (Noble False Widow)", image_url: "https://x/spiders/p1/a.jpg", power_score: 300 };
const fakeDb = (rows: Record<string, unknown>, count = 3) => ({
  from: (t: string) => {
    const q: any = { select: () => q, eq: () => q, not: () => Promise.resolve({ count }), maybeSingle: () => Promise.resolve({ data: rows[t] ?? null }) };
    return q;
  },
});
async function run(rows: Record<string, unknown>, statuses: number[], count = 3) {
  const real = globalThis.fetch, sent: any[] = [];
  Deno.env.set("LOVABLE_API_KEY", "test"); Deno.env.set("RESEND_API_KEY", "test");
  globalThis.fetch = ((_u: string, init: any) => { sent.push(JSON.parse(init.body)); return Promise.resolve(new Response("{}", { status: statuses.shift() ?? 200 })); }) as typeof fetch;
  try { return { said: await alertNewSpider(fakeDb(rows, count), spider, "Noble false widow", "San Francisco, California"), sent }; } finally { globalThis.fetch = real; }
}
const on = { site_alerts: { new_spider_email: true }, profiles: { display_name: "Ana", is_demo: false } };

Deno.test("a new spider sends one email to the owner", async () => {
  const { said, sent } = await run(on, [200]);
  assertEquals(said, "sent"); assertEquals(sent.length, 1); assertEquals(sent[0].to, ["bgilan@gmail.com"]);
  assertEquals(sent[0].subject, "New spider from Ana: Juniper <b>");
  assert(sent[0].html.includes("their 3rd spider") && !sent[0].html.includes("Juniper <b>") && sent[0].html.includes("found near San Francisco"));
});
Deno.test("nothing is sent when it's switched off or the player is a demo", async () => {
  assertEquals((await run({ ...on, site_alerts: { new_spider_email: false } }, [])).sent.length, 0);
  assertEquals((await run({ ...on, profiles: { display_name: "Demo", is_demo: true } }, [])).sent.length, 0);
  assertEquals((await run({ profiles: on.profiles }, [])).sent.length, 0);
});
Deno.test("a refused sender is tried once more, and a failure is swallowed", async () => {
  const again = await run(on, [403, 200]);
  assertEquals([again.said, again.sent.length], ["sent", 2]);
  assertEquals((await run(on, [500])).said, "failed");
});
Deno.test("a first spider says so", () => {
  const mail = alertEmail(spider, "Bo", "Noble false widow", 1, null);
  assertEquals(mail.subject, "First spider from Bo: Juniper <b>");
  assert(mail.html.includes("This is their first spider.") && !mail.html.includes("found near"));
});
