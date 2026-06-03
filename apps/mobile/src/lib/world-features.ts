// Shared world geometry loader for the journal map (#119) + globe (#113). Loads
// a bundled admin-0 TopoJSON (G-02 asset) carrying an ISO-3166-1 alpha-2 `code`
// per country, used by both screens.
//
// TopoJSON (not raw GeoJSON) on purpose: quantization + shared borders make the
// asset ~2x smaller (~100KB vs ~180KB) for the same fidelity — and it ships in
// every install + is parsed on every map open, so that size compounds. The
// decoder (`topojson-client`) is a ~3KB, active, pure-JS pass over our OWN
// bundled data. The file is self-generated from Natural Earth (canonical) and
// vendored, so there's no archived `world-atlas` dependency.
//
// The asset is a build-time `require`, so the app won't bundle until it exists
// at assets/geo/countries.json. Sourcing + prep: docs/native-map-globe-setup.md.

import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { CountryFeature } from './globe-geo';
import topology from '@/assets/geo/countries.json';

/** Shape of our prepped asset: a single `countries` object whose geometries
 *  carry `{ code }`. The cast is unavoidable — `resolveJsonModule` infers a
 *  structural literal type that doesn't unify with TopoJSON's `Topology`. */
interface WorldTopology extends Topology {
  objects: { countries: GeometryCollection<{ code: string }> };
}

let cached: CountryFeature[] | null = null;

/** Visited-map / globe geometry. Memoized — the conversion is pure and the
 *  asset never changes at runtime. */
export function loadWorldFeatures(): CountryFeature[] {
  if (cached) return cached;
  const world = topology as unknown as WorldTopology;
  cached = feature(world, world.objects.countries).features;
  return cached;
}
