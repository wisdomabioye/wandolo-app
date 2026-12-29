import type { Feature, Geometry } from 'geojson';
import type { Continent } from '@wandolo/shared';

export type AtlasFeature = Feature<Geometry, { code: string; name: string; continent: Continent }>;

/** How well the player knows a country; decides how brightly it is painted. */
export type CountryState = 'unseen' | 'seen' | 'mastered';

/** A temporary highlight that wins over the country's own colour. */
export type CountryMark = 'selected' | 'other' | 'correct' | 'wrong' | 'been' | 'wanted';

export interface AtlasCountry {
  code: string;
  name: string;
  continent: Continent;
  /** [lon, lat] of the middle of its largest landmass. */
  center: [number, number];
  /** Angular radius of that landmass in degrees. */
  radius: number;
}

export interface CameraTarget {
  lon: number;
  lat: number;
  zoom: number;
}
