import test from "node:test";
import assert from "node:assert/strict";
import { boundsOf, clusterAt, groupByPlace, kmBetween, nameFor, splitPlace } from "./sightings.js";

let n = 0;
const at = (latitude, longitude, place = null, power_score = 300) => ({ id: `s${n++}`, latitude, longitude, place, power_score });
const SF = "San Francisco, California, United States";

test("towns are named without the country for US places", () => {
  assert.deepEqual(splitPlace(SF), { town: "San Francisco", region: "California" });
  assert.deepEqual(splitPlace("Lethbridge, Alberta, Canada"), { town: "Lethbridge", region: "Alberta, Canada" });
  assert.deepEqual(splitPlace(null), { town: "", region: "" });
});

test("a sighting with no town joins the nearest one, unless it's far from all of them", () => {
  const list = [at(37.76, -122.44, SF, 310), at(37.78, -122.42, SF, 420), at(37.77, -122.45), at(44.06, -123.08, "Eugene, Oregon, United States"), at(10, 10)];
  const places = groupByPlace(list);
  assert.deepEqual(places.map((p) => [p.town, p.spiders.length]), [["San Francisco", 3], ["Eugene", 1], ["Off the beaten path", 1]]);
  assert.equal(places[0].top.power_score, 420);
  assert.deepEqual(groupByPlace([]), []);
  assert.equal(nameFor(list.slice(0, 3)), "San Francisco");
  assert.equal(nameFor(list.slice(0, 4)), "San Francisco and nearby");
});

test("spots merge when zoomed out, split when zoomed in, and never lose a spider", () => {
  const list = [at(37.76, -122.44), at(37.76, -122.44), at(37.8, -122.4), at(47.6, -122.34), at(39.6, -75.9)];
  for (let z = 0; z <= 12; z++) {
    const ids = clusterAt(list, z).flatMap((c) => c.spiders.map((s) => s.id));
    assert.equal(ids.length, list.length);
    assert.equal(new Set(ids).size, list.length);
  }
  assert.equal(clusterAt(list, 0).length, 2); // one for each coast
  assert.equal(clusterAt(list, 0, 200).length, 1);
  assert.deepEqual(clusterAt(list, 4).map((c) => c.spiders.length), [3, 1, 1]);
  assert.deepEqual(clusterAt(list, 12).map((c) => c.spiders.length), [2, 1, 1, 1]);
});

test("distance and bounds", () => {
  assert.ok(Math.abs(kmBetween({ latitude: 37.77, longitude: -122.42 }, { latitude: 34.05, longitude: -118.24 }) - 559) < 6);
  assert.deepEqual(boundsOf([at(1, 2), at(-3, 8)]), [2, -3, 8, 1]);
  assert.equal(boundsOf([]), null);
});
