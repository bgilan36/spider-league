import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { copyOf, deletePlayer, Refused } from "./player-data.ts";

function fakeDb({ admin = false, storageFails = false, files = 3 } = {}) {
  const done: string[] = [];
  let left = Array.from({ length: files }, (_, i) => ({ bucket: i % 2 ? "pod-images" : "spiders", path: `p1/${i}.jpg` }));
  const q: any = { select: () => q, eq: () => q, maybeSingle: () => Promise.resolve({ data: admin ? { role: "admin" } : null, error: null }) };
  return {
    done, from: () => q,
    rpc: (name: string, args: any) => {
      if (name === "player_files") return Promise.resolve({ data: [...left], error: null });
      if (name === "export_player") return Promise.resolve({ data: args.p_user === "p1" ? { account: {} } : null, error: null });
      done.push(`${name} ${args.p_by_admin} ${args.p_files}`);
      return Promise.resolve({ data: { spiders: 2 }, error: null });
    },
    storage: { from: (bucket: string) => ({ remove: (paths: string[]) => {
      if (storageFails) return Promise.resolve({ error: new Error("storage is down") });
      done.push(`${bucket} ${paths.length}`); left = left.filter((f) => !(f.bucket === bucket && paths.includes(f.path)));
      return Promise.resolve({ error: null });
    } }) },
  };
}

Deno.test("photos go before the account, in batches", async () => {
  const db = fakeDb({ files: 250 });
  assertEquals(await deletePlayer(db, "p1", false), { spiders: 2, files: 250 });
  assertEquals(db.done, ["spiders 100", "spiders 25", "pod-images 100", "pod-images 25", "delete_player false 250"]);
});
Deno.test("if the photos can't be removed, the account stays", async () => {
  const db = fakeDb({ storageFails: true });
  await assertRejects(() => deletePlayer(db, "p1", true));
  assertEquals(db.done, []);
});
Deno.test("an admin account is refused before anything is touched", async () => {
  const db = fakeDb({ admin: true });
  await assertRejects(() => deletePlayer(db, "p1", true), Refused);
  assertEquals(db.done, []);
});
Deno.test("a copy needs a real account", async () => {
  assertEquals(await copyOf(fakeDb(), "p1"), { account: {} });
  await assertRejects(() => copyOf(fakeDb(), "nobody"), Refused);
});
