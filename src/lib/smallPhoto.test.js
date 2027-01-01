import test from "node:test";
import assert from "node:assert/strict";
import { noSmall, smallPhoto } from "./smallPhoto.ts";

const photo = "https://x.supabase.co/storage/v1/object/public/spiders/cbefeb8c-4a0c-4b62-9226-6d3d0aa4cafd/1767000000.jpg";
test("only players' own photos have a small copy", () => {
  assert.equal(smallPhoto(photo), `${photo}.small.jpg`);
  for (const other of ["/library/orb.jpg", "https://x.supabase.co/storage/v1/object/public/spiders/avatars/cbefeb8c-4a0c-4b62-9226-6d3d0aa4cafd/a.jpg", "https://spiderleague.app/starter-spider.png", "", `${photo}.small.jpg`]) assert.equal(smallPhoto(other), other);
});
test("a copy that isn't there is only asked for once", () => {
  const old = photo.replace("1767", "1766");
  noSmall(old);
  assert.equal(smallPhoto(old), old);
});
