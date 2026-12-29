// How far, and which way, one spot is from another.

import { formatNumber } from '@wandolo/shared';
import { distanceKm } from './geometry';
import { DEG } from './projection';

const COMPASS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
];

/** The compass direction to set off in from `from` to reach `to`. */
export function directionTo([lon1, lat1]: [number, number], [lon2, lat2]: [number, number]): string {
  const turn = (lon2 - lon1) * DEG;
  const x = Math.sin(turn) * Math.cos(lat2 * DEG);
  const y =
    Math.cos(lat1 * DEG) * Math.sin(lat2 * DEG) -
    Math.sin(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.cos(turn);
  const bearing = (Math.atan2(x, y) / DEG + 360) % 360;
  return COMPASS[Math.round(bearing / 45) % COMPASS.length]!;
}

/** For example "about 1,200 km". */
export function howFar(from: [number, number], to: [number, number]): string {
  const km = distanceKm(from, to);
  return km < 100 ? 'under 100 km' : `about ${formatNumber(Math.round(km / 100) * 100)} km`;
}

/** For example "about 1,200 km south-east". */
export const wayTo = (from: [number, number], to: [number, number]): string =>
  `${howFar(from, to)} ${directionTo(from, to)}`;
