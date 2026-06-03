// Shared world geometry loader for the journal map (#119) + globe (#113). Loads
// the bundled admin-0 TopoJSON (G-02 asset) once and converts it to GeoJSON
// features carrying an ISO-3166-1 alpha-2 `code` per country.
//
// The asset is a build-time `require`, so the app won't bundle until it exists
// at assets/geo/countries-110m.json AND each feature has `properties.code` set
// to its alpha-2. Sourcing + prep instructions: docs/native-map-globe-setup.md.
//
// Needs `topojson-client` (+ @types/topojson-client, @types/topojson-specification).

import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { CountryFeature } from './globe-geo';
import topology from '@/assets/geo/countries-110m.json';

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
  const collection = feature(world, world.objects.countries);
  cached = collection.features;
  return cached;
}
