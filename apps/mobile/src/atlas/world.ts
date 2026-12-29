// The atlas's countries: their map features and what is known about each.
// Built by scripts/build-geo.mjs from Natural Earth.

import { geoContains, geoDistance } from 'd3-geo';
import geo from '@/assets/geo/atlas.json';
import { boundsOf, mainland } from './geometry';
import { DEG } from './projection';
import type { AtlasCountry, AtlasFeature } from './types';

/** Countries with a smaller angular radius (degrees) are specks: too small to
 *  see on the map, so they get a dot and may be tapped from just outside. */
export const SPECK_RADIUS = 0.8;
/** Share of the slack a speck keeps when the tap is on another country: about
 *  the size of its dot. */
const ON_LAND_SLACK = 0.3;

export interface World {
  features: AtlasFeature[];
  /** Country codes in a fixed order: the globe knows each by its position. */
  ids: string[];
  countries: Map<string, AtlasCountry>;
  /** The country at a point, else the nearest one within `slack` degrees, so
   *  that small states can be tapped. Countries `accepts` turns down are not
   *  there to be found, so they cannot take a tap from one that is. */
  countryAt(
    lonLat: [number, number],
    slack: number,
    accepts?: (code: string) => boolean,
  ): AtlasCountry | null;
}

export function buildWorld(features: AtlasFeature[]): World {
  const countries = new Map<string, AtlasCountry>();
  for (const feature of features) {
    const { code, name, continent } = feature.properties;
    const land = mainland(feature);
    // A code can cover several features; the biggest one speaks for it.
    if (land.radius > (countries.get(code)?.radius ?? -1)) {
      countries.set(code, { code, name, continent, ...land });
    }
  }
  const bounded = features.map((feature) => ({ feature, ...boundsOf(feature) }));
  return {
    features,
    ids: [...countries.keys()],
    countries,
    countryAt(lonLat, slack, accepts = () => true) {
      const hit = bounded.find(
        (b) => geoDistance(b.center, lonLat) <= b.reach && geoContains(b.feature, lonLat),
      )?.feature;
      // A nearby speck wins over what is under the tap. On land it must be very
      // close; at sea any country small for this zoom will do.
      let near: AtlasCountry | null = null;
      let best = (hit ? Math.min(slack * ON_LAND_SLACK, SPECK_RADIUS) : slack) * DEG;
      const limit = hit ? SPECK_RADIUS : slack;
      for (const c of countries.values()) {
        const distance = geoDistance(c.center, lonLat);
        if (c.radius < limit && distance < best && accepts(c.code)) {
          near = c;
          best = distance;
        }
      }
      if (near) return near;
      const code = hit?.properties.code;
      return code && accepts(code) ? countries.get(code)! : null;
    },
  };
}

let cached: World | null = null;

export function loadWorld(): World {
  cached ??= buildWorld((geo as unknown as { features: AtlasFeature[] }).features);
  return cached;
}
