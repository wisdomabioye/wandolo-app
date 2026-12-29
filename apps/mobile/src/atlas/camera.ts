// Where the globe looks and how large it is.

import { geoDistance, geoInterpolate } from 'd3-geo';
import { DEG, type Disc } from './projection';
import type { AtlasCountry, CameraTarget } from './types';

export const MIN_ZOOM = 0.9;
export const MAX_ZOOM = 8;
export const MAX_TILT = 80;
/** Share of the canvas the globe fills at zoom 1, leaving room for its glow. */
const FILL = 0.86;

export function discFor(width: number, height: number, zoom: number): Disc {
  'worklet';
  return { cx: width / 2, cy: height / 2, r: (Math.min(width, height) / 2) * FILL * zoom };
}

export function clamp(value: number, min: number, max: number): number {
  'worklet';
  return Math.max(min, Math.min(max, value));
}

/** The angle equal to `to` that is closest to `from`, so turns take the short way. */
export function shortestTurn(from: number, to: number): number {
  return from + ((((to - from) % 360) + 540) % 360) - 180;
}

/** Turn the whole globe so a country faces the viewer. */
export function facingCountry(country: AtlasCountry): CameraTarget {
  const [lon, lat] = country.center;
  return { lon, lat, zoom: 1 };
}

/** Facing the first of a list of countries, so that a map of them opens with one
 *  in view; `null` for an empty list. */
export function viewOfFirst(
  codes: readonly string[],
  countries: ReadonlyMap<string, AtlasCountry>,
): CameraTarget | null {
  const first = countries.get(codes[0] ?? '');
  return first ? facingCountry(first) : null;
}

/** Look between two countries, from far enough to see both. */
export function viewOfBoth(a: AtlasCountry, b: AtlasCountry): CameraTarget {
  const [lon, lat] = geoInterpolate(a.center, b.center)(0.5);
  const reach = geoDistance(a.center, b.center) / DEG / 2 + Math.max(a.radius, b.radius);
  return { lon, lat: clamp(lat, -MAX_TILT, MAX_TILT), zoom: clamp(45 / reach, 1, 4) };
}

/** Look straight at a country, closer for smaller ones. */
export function viewOfCountry(country: AtlasCountry): CameraTarget {
  const [lon, lat] = country.center;
  return { lon, lat, zoom: clamp(30 / Math.max(country.radius, 1), 1.2, 4) };
}
