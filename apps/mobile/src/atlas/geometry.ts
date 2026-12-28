// Measurements of map features.

import { geoArea, geoCentroid, geoDistance } from 'd3-geo';
import type { Position } from 'geojson';
import { DEG } from './projection';
import type { AtlasFeature } from './types';

export function polygonsOf(feature: AtlasFeature): Position[][][] {
  const g = feature.geometry;
  if (g.type === 'Polygon') return [g.coordinates];
  return g.type === 'MultiPolygon' ? g.coordinates : [];
}

/** A circle holding all of a feature's land: a quick way to rule it out. */
export function boundsOf(feature: AtlasFeature): { center: [number, number]; reach: number } {
  const center = geoCentroid(feature);
  let reach = 0;
  for (const polygon of polygonsOf(feature)) {
    for (const [lon, lat] of polygon[0]!) {
      reach = Math.max(reach, geoDistance(center, [lon!, lat!]));
    }
  }
  return { center, reach };
}

/** The middle and angular size of a country's largest landmass, which is where
 *  a map should look (France, not the average of France and French Guiana). */
export function mainland(feature: AtlasFeature): { center: [number, number]; radius: number } {
  let best = { area: -1, center: [0, 0] as [number, number], radius: 0 };
  for (const coordinates of polygonsOf(feature)) {
    const polygon = { type: 'Polygon' as const, coordinates };
    const area = geoArea(polygon);
    if (area <= best.area) continue;
    const center = geoCentroid(polygon);
    const radius =
      Math.max(...coordinates[0]!.map(([lon, lat]) => geoDistance(center, [lon!, lat!]))) / DEG;
    best = { area, center, radius };
  }
  return { center: best.center, radius: best.radius };
}
