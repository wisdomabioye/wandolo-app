// Build the globe's map (assets/geo/atlas.json). Reproducible.
//
// Source: Natural Earth admin-0 1:50m, which has the small states the 1:110m
// one lacks — https://github.com/nvkelso/natural-earth-vector
//   geojson/ne_50m_admin_0_countries.geojson
// The raw source is not committed. This strips it to an alpha-2 code, name and
// continent, rounds coordinates, simplifies (Douglas-Peucker) and winds rings
// the way d3-geo expects.
//
//   node scripts/build-geo.mjs [raw.geojson] [output.json] [tolerance°]

import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { geoArea } from 'd3-geo';
import { dissolve } from './dissolve.mjs';
import { splitAtLatitude } from './split.mjs';

const INPUT = process.argv[2] ?? 'geojson/ne_50m_admin_0_countries.geojson';
const OUTPUT = process.argv[3] ?? 'assets/geo/atlas.json';

// 3 decimal places ≈ 111m, well under the map picture's 10km pixels.
const PRECISION = 3;
const FACTOR = 10 ** PRECISION;

/** Natural Earth packs the alpha-2 in `ISO_A2`, falling back to `ISO_A2_EH`
 *  (the "with disputed-territory overrides" variant) which fills NO/FR/XK/TW. */
function isoCode(props) {
  for (const field of ['ISO_A2', 'ISO_A2_EH']) {
    const v = props[field];
    if (typeof v === 'string' && /^[A-Z]{2}$/.test(v)) return v;
  }
  return null; // no recognized ISO code → dropped, unless part of another
}

/** Areas Natural Earth draws apart, without a code, that belong to a country in
 *  the usual list of 195. Left out, they would be holes in the map. */
const PART_OF = { Somaliland: 'Somalia', 'Northern Cyprus': 'Cyprus' };

/** Natural Earth draws Morocco with the part of Western Sahara it holds. The
 *  map follows the UN's border instead, which is also what Morocco's published
 *  area measures: everything south of this line is Western Sahara. */
const SAHARA_BORDER = 27.656445;

/** Moves Morocco's land south of the border to Western Sahara. */
function moveSahara(byName) {
  const morocco = byName.get('Morocco');
  const sahara = byName.get('Western Sahara');
  if (morocco?.geometry.type !== 'Polygon' || !sahara) throw new Error('Cannot split Morocco');
  const [outer, ...holes] = morocco.geometry.coordinates;
  const { north, south } = splitAtLatitude(outer, SAHARA_BORDER);
  byName.set('Morocco', { ...morocco, geometry: { type: 'Polygon', coordinates: [north, ...holes] } });
  const moved = { type: 'Polygon', coordinates: [south] };
  byName.set('Western Sahara', { ...sahara, geometry: dissolve(sahara.geometry, moved) });
}

/** The features with borders moved and parts joined into their countries. */
function withBorders(all) {
  const byName = new Map(all.map((f) => [f.properties.ADMIN, f]));
  moveSahara(byName);
  for (const [part, whole] of Object.entries(PART_OF)) {
    const guest = byName.get(part);
    const host = byName.get(whole);
    if (!guest || !host) throw new Error(`Cannot join ${part} into ${whole}`);
    byName.set(whole, { ...host, geometry: dissolve(host.geometry, guest.geometry) });
    byName.delete(part);
  }
  return [...byName.values()];
}

function roundCoords(node) {
  return typeof node[0] === 'number'
    ? [Math.round(node[0] * FACTOR) / FACTOR, Math.round(node[1] * FACTOR) / FACTOR]
    : node.map(roundCoords);
}

// Douglas-Peucker simplification. 0.08° is about the size of a pixel of the map
// picture, so finer detail could not be seen. Override via GEO_SIMPLIFY.
const SIMPLIFY_TOLERANCE = Number(process.argv[4] ?? process.env.GEO_SIMPLIFY ?? 0.08); // degrees — perpendicular distance

function perpDistance(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function douglasPeucker(points, tol) {
  if (points.length < 3) return points;
  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpDistance(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist <= tol) return [points[0], points[end]];
  const left = douglasPeucker(points.slice(0, index + 1), tol);
  const right = douglasPeucker(points.slice(index), tol);
  return left.slice(0, -1).concat(right);
}

/** Simplify a closed ring, keeping it closed and valid (≥4 points). Tiny rings
 *  pass through untouched so small island nations don't collapse. */
function simplifyRing(ring) {
  if (ring.length <= 5) return ring;
  const simplified = douglasPeucker(ring.slice(0, -1), SIMPLIFY_TOLERANCE);
  if (simplified.length < 3) return ring; // over-simplified — keep the original
  return [...simplified, simplified[0]];
}

function simplifyGeometry(geometry) {
  return geometry.type === 'Polygon'
    ? { ...geometry, coordinates: geometry.coordinates.map(simplifyRing) }
    : { ...geometry, coordinates: geometry.coordinates.map((poly) => poly.map(simplifyRing)) };
}

// Natural Earth is GeoJSON RFC 7946 (exterior rings counterclockwise). d3-geo's
// spherical geoContains/geoPath use the OPPOSITE convention (clockwise exterior),
// so raw NE renders every country as its complement (the whole globe). A naive
// per-ring reverse is NOT enough — large/antimeridian-crossing shapes (US+Alaska,
// Russia, Antarctica) need *spherical* orientation. We measure each ring's
// spherical area with d3's own `geoArea` and orient deterministically:
//   exterior → "small" side (< hemisphere);  holes → opposite (the complement).
const HEMISPHERE = 2 * Math.PI;

/** Orient a ring so its standalone spherical area is small (`wantSmall`) or large. */
function orientRing(ring, wantSmall) {
  const isSmall = geoArea({ type: 'Polygon', coordinates: [ring] }) < HEMISPHERE;
  return isSmall === wantSmall ? ring : [...ring].reverse();
}

/** A polygon is `[exterior, ...holes]`: exterior small-side, holes opposite. */
function rewindPolygon(rings) {
  const [exterior, ...holes] = rings;
  return [orientRing(exterior, true), ...holes.map((h) => orientRing(h, false))];
}

function rewindRings(geometry) {
  return geometry.type === 'Polygon'
    ? { ...geometry, coordinates: rewindPolygon(geometry.coordinates) }
    : { ...geometry, coordinates: geometry.coordinates.map(rewindPolygon) };
}

/** Natural Earth files mid-ocean states under "Seven seas"; put them where
 *  atlases usually do. */
function continentOf(code, props) {
  const override = {
    MU: 'Africa', SC: 'Africa', SH: 'Africa', MV: 'Asia', IO: 'Asia',
    GS: 'Antarctica', TF: 'Antarctica', HM: 'Antarctica',
  }[code];
  return override ?? props.CONTINENT;
}

const raw = JSON.parse(readFileSync(INPUT, 'utf8'));
const dropped = [];
const features = [];
for (const f of withBorders(raw.features)) {
  const code = isoCode(f.properties);
  if (!code) {
    dropped.push(f.properties.ADMIN ?? '(unknown)');
    continue;
  }
  // round → simplify (drop vertices) → rewind (orient for d3). Rewind last so it
  // measures spherical area on the final simplified rings.
  let geometry = { type: f.geometry.type, coordinates: roundCoords(f.geometry.coordinates) };
  geometry = simplifyGeometry(geometry);
  geometry = rewindRings(geometry);
  const properties = { code, name: f.properties.NAME, continent: continentOf(code, f.properties) };
  features.push({ type: 'Feature', properties, geometry });
}

mkdirSync(dirname(OUTPUT), { recursive: true });
writeFileSync(OUTPUT, JSON.stringify({ type: 'FeatureCollection', features }));

const kb = (statSync(OUTPUT).size / 1024).toFixed(0);
console.log(`[build-geo] ${features.length} countries → ${OUTPUT} (${kb} KB)`);
if (dropped.length) console.log(`[build-geo] dropped ${dropped.length} (no ISO alpha-2): ${dropped.join(', ')}`);
