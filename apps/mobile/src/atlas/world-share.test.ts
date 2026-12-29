import { describe, expect, it } from 'vitest';
import type { AtlasEntry } from '@wandolo/shared';
import { worldShare } from './world-share';

const entry = (code: string, continent: AtlasEntry['continent']) =>
  [code, { code, name: code, continent, flagUrl: null }] as const;
const entries = new Map([
  entry('NG', 'Africa'),
  entry('GH', 'Africa'),
  entry('JP', 'Asia'),
  entry('BR', 'South America'),
]);

describe('share of the world', () => {
  it('counts known countries and their continents', () => {
    expect(worldShare(['JP', 'NG', 'GH', 'XX'], entries)).toEqual({
      countries: 3,
      percent: 75,
      continents: 2,
      topContinent: 'Africa',
    });
    expect(worldShare([], entries).topContinent).toBeNull();
    expect(worldShare(['JP', 'NG'], entries).topContinent).toBeNull();
  });
});
