// Where to look for each continent.

import type { Continent, TouchableContinent } from '@wandolo/shared';
import type { CameraTarget } from './types';

export const CONTINENT_VIEWS: Record<TouchableContinent, CameraTarget> = {
  Africa: { lon: 18, lat: 3, zoom: 1.35 },
  Asia: { lon: 90, lat: 30, zoom: 1.2 },
  Europe: { lon: 14, lat: 50, zoom: 2.2 },
  'North America': { lon: -96, lat: 40, zoom: 1.3 },
  'South America': { lon: -60, lat: -20, zoom: 1.45 },
  Oceania: { lon: 145, lat: -24, zoom: 1.6 },
};

/** A fresh target each time, so asking for the same view again flies there.
 *  Null for Antarctica, which has no view of its own. */
export function continentView(continent: Continent): CameraTarget | null {
  return continent === 'Antarctica' ? null : { ...CONTINENT_VIEWS[continent] };
}
