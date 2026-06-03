// Shared world geometry loader for the journal map (#119) + globe (#113). Loads
// a bundled admin-0 GeoJSON (G-02 asset) carrying an ISO-3166-1 alpha-2 `code`
// per country, used by both screens.
//
// Plain GeoJSON (not TopoJSON) on purpose: no runtime decoder, no extra
// dependency, and Natural Earth — the canonical, actively-maintained source —
// already ships `ISO_A2`, so prep is just renaming that field to `code`. The
// asset is vendored into our repo, so it's reproducible and never rots.
//
// The asset is a build-time `require`, so the app won't bundle until it exists
// at assets/geo/countries.json. Sourcing + prep: docs/native-map-globe-setup.md.

import type { FeatureCollection, Geometry } from 'geojson';
import type { CountryFeature } from './globe-geo';
import countries from '@/assets/geo/countries.json';

/** The cast is unavoidable — `resolveJsonModule` infers a structural literal
 *  type (`type: string`, …) that doesn't unify with GeoJSON's `FeatureCollection`. */
const COLLECTION = countries as unknown as FeatureCollection<Geometry, { code: string }>;

let cached: CountryFeature[] | null = null;

/** Visited-map / globe geometry. Memoized — the asset never changes at runtime. */
export function loadWorldFeatures(): CountryFeature[] {
  if (cached) return cached;
  cached = COLLECTION.features;
  return cached;
}
