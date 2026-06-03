// Build the G-02 world geometry asset (assets/geo/countries.json) for the
// journal map (#119) + globe (#113). Reproducible, dependency-free.
//
// Source: Natural Earth admin-0 1:110m (canonical, actively maintained) —
//   https://github.com/nvkelso/natural-earth-vector
//   geojson/ne_110m_admin_0_countries.geojson
// The raw source (~838KB, 168 props/feature) is NOT committed; this script
// strips it to an alpha-2 `code`, rounds coordinates, and rewinds rings to
// d3-geo's winding convention (~185KB output).
//
//   node scripts/build-geo.mjs [path-to-raw.geojson]
//
// Default input: ./geojson/ne_110m_admin_0_countries.geojson
// Requires `d3-geo` installed (used for spherical ring orientation) — it's part
// of the feature's install set, so it's present after setup.

import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { geoArea } from 'd3-geo';

const INPUT = process.argv[2] ?? 'geojson/ne_110m_admin_0_countries.geojson';
const OUTPUT = 'assets/geo/countries.json';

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

const raw = JSON.parse(readFileSync(INPUT, 'utf8'));
const dropped = [];
const features = [];
for (const f of raw.features) {
  const code = isoCode(f.properties);
  if (!code) {
    dropped.push(f.properties.ADMIN ?? '(unknown)');
    continue;
  }
  const geometry = rewindRings({ type: f.geometry.type, coordinates: roundCoords(f.geometry.coordinates) });
  features.push({ type: 'Feature', properties: { code }, geometry });
}

mkdirSync(dirname(OUTPUT), { recursive: true });
writeFileSync(OUTPUT, JSON.stringify({ type: 'FeatureCollection', features }));

const kb = (statSync(OUTPUT).size / 1024).toFixed(0);
console.log(`[build-geo] ${features.length} countries → ${OUTPUT} (${kb} KB)`);
if (dropped.length) console.log(`[build-geo] dropped ${dropped.length} (no ISO alpha-2): ${dropped.join(', ')}`);
