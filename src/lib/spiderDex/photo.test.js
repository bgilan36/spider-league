import test from "node:test";
import assert from "node:assert/strict";
import { speciesPhoto } from "./photo.ts";

const thumb = (path, size = 640) => `https://thumb.wikimedia.org/wikipedia/commons/thumb/${path}/${size}px-${path.split("/")[2]}?utm_source=en.wikipedia.org`;

test("reference photos are asked for at a width Wikimedia serves", () => {
  assert.equal(speciesPhoto(thumb("0/05/Tibellus_oblongus.JPG"), 500), "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Tibellus_oblongus.JPG/500px-Tibellus_oblongus.JPG");
  assert.equal(speciesPhoto(thumb("9/95/Female-hobo.gif"), 960), "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/Female-hobo.gif/960px-Female-hobo.gif");
});

test("a renamed photo is followed, and one of the wrong species is dropped", () => {
  assert.equal(speciesPhoto(thumb("e/eb/Crab_spider_%28Misumena_Vatia%29_with_prey_silver-spotted_skipper_%28Hesperia_comma%29.jpg"), 500),
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Crab_spider_%28Misumena_vatia%29_with_prey_silver-spotted_skipper_%28Hesperia_comma%29.jpg/500px-Crab_spider_%28Misumena_vatia%29_with_prey_silver-spotted_skipper_%28Hesperia_comma%29.jpg");
  assert.equal(speciesPhoto(thumb("5/58/Hogna_frondicola.jpg"), 500), null);
});

test("full-size and non-Wikimedia photos are left alone", () => {
  const full = "https://upload.wikimedia.org/wikipedia/commons/9/9e/Physocyclus.globosus.female.-.tanikawa.jpg";
  assert.equal(speciesPhoto(full, 500), full);
  assert.equal(speciesPhoto("https://photos.test/a.jpg", 960), "https://photos.test/a.jpg");
  assert.equal(speciesPhoto(null, 500), null);
});
