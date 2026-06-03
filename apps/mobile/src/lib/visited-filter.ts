// Journal map (K-03) — pure helpers for highlighting visited countries on a
// Mapbox map. Mapbox ships the admin-0 country geometry (the
// `mapbox.country-boundaries-v1` tileset), so we only supply the visited ISO
// codes; no own coordinates/TopoJSON needed. Kept dep-free so it's unit-tested
// independently of the native map.

/** A Mapbox style expression (heterogeneous nested array — the one genuinely
 *  untyped shape Mapbox uses; modelled recursively rather than with `unknown`). */
export type MapExpression = (string | number | boolean | MapExpression)[];

export const MAPBOX_COUNTRY_SOURCE = 'mapbox://mapbox.country-boundaries-v1';
export const MAPBOX_COUNTRY_SOURCE_LAYER = 'country_boundaries';

/** Mapbox country ISO codes are uppercase ISO-3166-1 alpha-2, matching our
 *  `country.code`. De-duped + uppercased defensively. */
export function normalizeIsoCodes(codes: readonly string[]): string[] {
  return [...new Set(codes.map((c) => c.toUpperCase()))];
}

/** Fill-layer filter selecting the boundary features whose ISO-2 is visited.
 *  Empty list → a filter that matches nothing (so the layer renders blank
 *  rather than every country). */
export function visitedCountriesFilter(codes: readonly string[]): MapExpression {
  return ['in', ['get', 'iso_3166_1'], ['literal', normalizeIsoCodes(codes)]];
}
