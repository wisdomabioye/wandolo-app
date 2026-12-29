// Where the globe looks and how large it is.

import type { AtlasCountry, CameraTarget } from './types';
import type { Disc } from './projection';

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

/** Look straight at a country, closer for smaller ones. */
export function viewOfCountry(country: AtlasCountry): CameraTarget {
  const [lon, lat] = country.center;
  return { lon, lat, zoom: clamp(30 / Math.max(country.radius, 1), 1.2, 4) };
}
