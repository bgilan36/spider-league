import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { allowance, looksLikeEmail, PER_DAY, resetEmail, sendReset } from "./password-reset.ts";

const NOW = Date.parse("2027-01-04T18:00:00Z");
function fakeDb(user: any | null, calls: string[] = []) {
  return {
    rpc: (_: string, a: any) => { calls.push(`find ${a.p_email}`); return Promise.resolve({ data: user ? { id: user.id } : null, error: null }); },
    auth: { admin: {
      getUserById: () => Promise.resolve({ data: { user }, error: null }),
      updateUserById: (_: string, a: any) => { calls.push(`count ${a.app_metadata.reset_links.length}`); return Promise.resolve({ error: null }); },
      generateLink: (a: any) => { calls.push(`link ${a.type} ${a.email}`); return Promise.resolve({ data: { properties: { hashed_token: "abc+/=" } }, error: null }); },
    } },
  };
}
async function run(user: any | null, email = "ana@example.com", status = 200) {
  const real = globalThis.fetch, sent: any[] = [], calls: string[] = [];
  Deno.env.set("LOVABLE_API_KEY", "test"); Deno.env.set("RESEND_API_KEY", "test");
  globalThis.fetch = ((_u: string, init: any) => { sent.push(JSON.parse(init.body)); return Promise.resolve(new Response("{}", { status })); }) as typeof fetch;
  try { return { said: await sendReset(fakeDb(user, calls), email, NOW), sent, calls }; } finally { globalThis.fetch = real; }
}
const ana = { id: "p1", email: "ana@example.com", app_metadata: { provider: "email" } };

Deno.test("a player gets one email, at the address on the account, with a link to the site", async () => {
  const { said, sent, calls } = await run(ana, "ANA@example.com");
  assertEquals(said, "sent");
  assertEquals(sent.length, 1);
  assertEquals(sent[0].to, ["ana@example.com"]);
  assert(sent[0].html.includes("https://spiderleague.app/reset-password?t=abc%2B%2F%3D") && sent[0].text.includes("https://spiderleague.app/reset-password?t=abc%2B%2F%3D"));
  // Nothing may change on the account after the link is made, in case that cancels it.
  assertEquals(calls, ["find ANA@example.com", "count 1", "link recovery ana@example.com"]);
});
Deno.test("nobody is written to for an unknown address or a demo", async () => {
  assertEquals((await run(null)).sent.length, 0);
  const demo = await run(ana, "demo+123_ab@spiderleague.com");
  assertEquals([demo.said, demo.sent.length, demo.calls.length], ["none", 0, 0]);
});
Deno.test("three a day, and not two in the same minute", async () => {
  const ago = (ms: number) => new Date(NOW - ms).toISOString();
  assertEquals((await run({ ...ana, app_metadata: { reset_links: [ago(20_000)] } })).said, "wait");
  assertEquals((await run({ ...ana, app_metadata: { reset_links: [ago(3.6e6), ago(7.2e6), ago(9e6)] } })).sent.length, 0);
  assertEquals((await run({ ...ana, app_metadata: { reset_links: [ago(3.6e6), ago(2 * 86_400_000), ago(3 * 86_400_000)] } })).said, "sent");
  assertEquals(allowance("nonsense", NOW).sent.length, 1);
  assertEquals(PER_DAY, 3);
});
Deno.test("a refused email is reported, not swallowed", async () => {
  let failed = false;
  try { await run(ana, "ana@example.com", 500); } catch { failed = true; }
  assert(failed);
});
Deno.test("only real addresses are looked up, and the email carries no script", () => {
  assert(looksLikeEmail("a.b+c@example.co.uk"));
  for (const bad of ["", "ana", "ana@", "ana@home", "a b@example.com", "<a@example.com>", 5, "x".repeat(250) + "@example.com"]) assert(!looksLikeEmail(bad));
  assert(!/<script|javascript:/i.test(resetEmail("https://spiderleague.app/reset-password?t=1").html));
});
