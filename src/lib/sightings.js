/** Grouping for the sightings map. Pure functions, so they can be tested without a map. */

const RAD = Math.PI / 180;

/** Rough distance in kilometers. Plenty for "which town is this near". */
export function kmBetween(a, b) {
  const x = (b.longitude - a.longitude) * RAD * Math.cos(((a.latitude + b.latitude) / 2) * RAD);
  const y = (b.latitude - a.latitude) * RAD;
  return Math.hypot(x, y) * 6371;
}

const middle = (list) => ({
  latitude: list.reduce((n, s) => n + s.latitude, 0) / list.length,
  longitude: list.reduce((n, s) => n + s.longitude, 0) / list.length,
});
const strongest = (list) => list.reduce((a, b) => (b.power_score > a.power_score ? b : a));

/** "San Francisco, California, United States" becomes a town and the rest of its address. */
export function splitPlace(place) {
  const parts = String(place ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  const region = parts.slice(1).filter((p) => !/^(united states( of america)?|usa|us)$/i.test(p));
  return { town: parts[0] ?? "", region: region.join(", ") };
}

/**
 * Sightings by town, busiest first. A sighting saved without a town joins the nearest one
 * within 40 km, and otherwise stands on its own.
 */
export function groupByPlace(sightings) {
  const towns = new Map();
  for (const s of sightings) if (s.place) {
    const key = s.place.trim().toLowerCase();
    if (!towns.has(key)) towns.set(key, { key, ...splitPlace(s.place), spiders: [] });
    towns.get(key).spiders.push(s);
  }
  const named = [...towns.values()].map((t) => ({ t, at: middle(t.spiders) }));
  for (const s of sightings) if (!s.place) {
    const near = named.map(({ t, at }) => ({ t, km: kmBetween(at, s) })).sort((a, b) => a.km - b.km)[0];
    if (near && near.km <= 40) near.t.spiders.push(s);
    else towns.set(s.id, { key: s.id, town: "Off the beaten path", region: "", spiders: [s] });
  }
  return [...towns.values()]
    .map((t) => ({ ...t, ...middle(t.spiders), top: strongest(t.spiders) }))
    .sort((a, b) => b.spiders.length - a.spiders.length || b.top.power_score - a.top.power_score);
}

/** What to call a handful of sightings that share a spot on the map. */
export function nameFor(sightings) {
  const places = groupByPlace(sightings);
  return places.length > 1 ? `${places[0].town} and nearby` : places[0]?.town ?? "";
}

/** Where a point falls on a world map drawn at this zoom, in pixels. Matches MapLibre's 512px tiles. */
export function worldPixels({ latitude, longitude }, zoom) {
  const size = 512 * 2 ** zoom;
  const sin = Math.sin(Math.max(-85.05, Math.min(85.05, latitude)) * RAD);
  return { x: ((longitude + 180) / 360) * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
}

/** Sightings that would overlap on screen at this zoom, gathered into one spot each. Fullest spots first. */
export function clusterAt(sightings, zoom, radius = 44) {
  const spots = new Map();
  for (const s of sightings) {
    const key = `${s.latitude},${s.longitude}`;
    if (!spots.has(key)) spots.set(key, { latitude: s.latitude, longitude: s.longitude, ...worldPixels(s, zoom), spiders: [] });
    spots.get(key).spiders.push(s);
  }
  const waiting = [...spots.values()].sort((a, b) => b.spiders.length - a.spiders.length);
  const used = new Set();
  const out = [];
  for (const seed of waiting) {
    if (used.has(seed)) continue;
    const spiders = [];
    for (const other of waiting) {
      if (used.has(other) || Math.hypot(other.x - seed.x, other.y - seed.y) > radius) continue;
      used.add(other);
      spiders.push(...other.spiders);
    }
    // Drawn at the fullest point, not the average, so two spots always stay at least `radius` apart.
    out.push({ latitude: seed.latitude, longitude: seed.longitude, spiders, top: strongest(spiders) });
  }
  return out.sort((a, b) => b.spiders.length - a.spiders.length);
}

/** [west, south, east, north], or null with nothing to show. */
export function boundsOf(sightings) {
  if (!sightings.length) return null;
  const lat = sightings.map((s) => s.latitude), lng = sightings.map((s) => s.longitude);
  return [Math.min(...lng), Math.min(...lat), Math.max(...lng), Math.max(...lat)];
}
