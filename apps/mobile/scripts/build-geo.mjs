// Build the G-02 world geometry asset (assets/geo/countries.json) for the
// journal map (#119) + globe (#113). Reproducible, dependency-free.
//
// Source: Natural Earth admin-0 1:110m (canonical, actively maintained) —
//   https://github.com/nvkelso/natural-earth-vector
//   geojson/ne_110m_admin_0_countries.geojson
// The raw source (~838KB, 168 props/feature) is NOT committed; this script
// strips it to an alpha-2 `code`, rounds coordinates, and rewinds rings to
// d3-geo's winding convention, and simplifies (Douglas-Peucker) → ~84KB output.
//
//   node scripts/build-geo.mjs [raw.geojson] [output.json] [tolerance°]
//
// The atlas globe uses the 1:50m source (also not committed), which has the
// small states the 1:110m one lacks:
//   node scripts/build-geo.mjs ne_50m.geojson assets/geo/atlas.json 0.08
//
// Default input: ./geojson/ne_110m_admin_0_countries.geojson
// Requires `d3-geo` installed (used for spherical ring orientation) — it's part
// of the feature's install set, so it's present after setup.

import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { geoArea } from 'd3-geo';

const INPUT = process.argv[2] ?? 'geojson/ne_110m_admin_0_countries.geojson';
const OUTPUT = process.argv[3] ?? 'assets/geo/countries.json';

// 3 decimal places ≈ 111m — finer than 1:110m source vertex spacing, so visually
// lossless, and the journal map/globe render at ≤400px where it's far below a pixel.
const PRECISION = 3;
const FACTOR = 10 ** PRECISION;

/** Natural Earth packs the alpha-2 in `ISO_A2`, falling back to `ISO_A2_EH`
 *  (the "with disputed-territory overrides" variant) which fills NO/FR/XK/TW. */
function isoCode(props) {
  for (const field of ['ISO_A2', 'ISO_A2_EH']) {
    const v = props[field];
    if (typeof v === 'string' && /^[A-Z]{2}$/.test(v)) return v;
  }
  return null; // no recognized ISO code (e.g. N. Cyprus, Somaliland) → dropped
}

function roundCoords(node) {
  return typeof node[0] === 'number'
    ? [Math.round(node[0] * FACTOR) / FACTOR, Math.round(node[1] * FACTOR) / FACTOR]
    : node.map(roundCoords);
}

// Douglas-Peucker simplification. The interactive globe reprojects every vertex
// of every country on each drag frame, so vertex count is the framerate budget;
// at a ≤400px render the 1:110m source is far more detailed than needed. Tuned to
// drop ~60% of vertices while keeping country shapes recognizable. (Hit-testing
// uses the same simplified rings, so taps stay consistent with what's drawn.)
// 0.4° ≈ 44km perpendicular tolerance — drops ~60% of vertices (10.6k → ~4.1k)
// while keeping country shapes recognizable at a ≤400px render. Override via
// GEO_SIMPLIFY to retune if the source detail changes.
const SIMPLIFY_TOLERANCE = Number(process.argv[4] ?? process.env.GEO_SIMPLIFY ?? 0.4); // degrees — perpendicular distance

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
for (const f of raw.features) {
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
