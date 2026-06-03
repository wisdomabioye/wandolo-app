// Globe geometry (G-03, per ADR-0004). Pure d3-geo helpers — the orthographic
// projection setup + the tap→country hit-test (geoContains), which the ADR
// calls out as the unit-testable core. The Skia rendering (components/globe.tsx)
// is device-verified; THIS file is unit-tested once `d3-geo` is installed.
//
// Install: `npx expo install d3-geo topojson-client` (+ @types/d3-geo
// @types/geojson @types/topojson-*), and bundle a self-generated world admin-0
// TopoJSON (G-02 asset) — see docs/native-map-globe-setup.md.

import { geoContains, geoEqualEarth, geoOrthographic, type GeoProjection } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';

/** Globe orientation — longitude (lambda) + latitude (phi) at the centre. */
export interface GlobeRotation {
  lambda: number;
  phi: number;
}

/** A country feature carrying its ISO-2 code in `properties.code`. */
export type CountryFeature = Feature<Geometry, { code: string }>;

/** Orthographic projection fitted to a `size`×`size` square, rotated so
 *  [lambda, phi] faces the viewer. */
export function createGlobeProjection(size: number, rotation: GlobeRotation): GeoProjection {
  return geoOrthographic()
    .translate([size / 2, size / 2])
    .scale(size / 2 - 1)
    .rotate([-rotation.lambda, -rotation.phi])
    .clipAngle(90); // hide the back hemisphere
}

/** Flat, equal-area projection (Equal Earth) auto-fitted to a `width`×`height`
 *  box around the given features — used by the 2D journal choropleth. Equal-area
 *  keeps country sizes honest (no Mercator polar bloat). Shares `countryAtPoint`
 *  with the globe since both are plain `GeoProjection`s. */
export function createFlatProjection(
  width: number,
  height: number,
  features: readonly CountryFeature[],
): GeoProjection {
  const collection: FeatureCollection<Geometry, { code: string }> = {
    type: 'FeatureCollection',
    features: [...features],
  };
  return geoEqualEarth().fitSize([width, height], collection);
}

/** The country whose geometry contains the tapped screen point, or null (ocean
 *  or the back of the globe — `invert` returns a point, `clipAngle` + the
 *  geometry test reject non-land). */
export function countryAtPoint(
  projection: GeoProjection,
  features: readonly CountryFeature[],
  point: [number, number],
): CountryFeature | null {
  const lngLat = projection.invert?.(point);
  if (!lngLat) return null;
  for (const feature of features) {
    if (geoContains(feature, lngLat)) return feature;
  }
  return null;
}
