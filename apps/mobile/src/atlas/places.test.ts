import { describe, expect, it } from 'vitest';
import { parseCatalog } from '@wandolo/shared';
import bundled from '@/assets/content/catalog.json';
import { countByContinent, placeOf, countriesIn, searchCountries } from './places';
import { SPECK_RADIUS, loadWorld } from './world';

const world = loadWorld();
const { atlas } = parseCatalog(bundled, 'https://example.org/v1');
const entries = new Map(atlas.map((a) => [a.code, a]));

describe('the listed countries', () => {
  it('are all 195, each on the map and on the same continent', () => {
    expect(entries.size).toBe(195);
    for (const entry of entries.values()) {
      expect(world.countries.get(entry.code)?.continent, entry.code).toBe(entry.continent);
    }
  });

  it('can each be tapped when too small to see', () => {
    const specks = [...entries.keys()]
      .map((code) => world.countries.get(code)!)
      .filter((c) => c.radius < SPECK_RADIUS);
    expect(specks.length).toBeGreaterThan(20);
    for (const c of specks) expect(world.countryAt(c.center, 1)?.code, c.code).toBe(c.code);
  });

  it('take their name and flag from the content, territories from the map', () => {
    expect(placeOf(world.countries.get('CD')!, entries)).toMatchObject({
      name: 'Democratic Republic of the Congo',
      listed: true,
    });
    expect(placeOf(world.countries.get('GL')!, entries)).toMatchObject({
      name: 'Greenland',
      flagUrl: null,
      listed: false,
    });
  });

  it('can be counted by continent', () => {
    const counts = countByContinent(entries.values());
    expect(counts.Africa).toBe(54);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(195);
  });
});

describe('countriesIn', () => {
  it('keeps one continent and sorts it by name', () => {
    const entry = (code: string, name: string, continent: 'Africa' | 'Asia') =>
      [code, { code, name, continent, flagUrl: '' }] as const;
    const entries = new Map([
      entry('NG', 'Nigeria', 'Africa'),
      entry('JP', 'Japan', 'Asia'),
      entry('EG', 'Egypt', 'Africa'),
    ]);
    expect(countriesIn(entries, 'Africa').map((e) => e.code)).toEqual(['EG', 'NG']);
  });
});

describe('searchCountries', () => {
  it('ignores case and accents, and can keep to some continents', () => {
    const entry = (code: string, name: string, continent: 'Africa' | 'South America') =>
      [code, { code, name, continent, flagUrl: '' }] as const;
    const entries = new Map([
      entry('CI', 'Côte d’Ivoire', 'Africa'),
      entry('PE', 'Peru', 'South America'),
    ]);
    expect(searchCountries(entries, 'COTE').map((e) => e.code)).toEqual(['CI']);
    // Either apostrophe finds it.
    expect(searchCountries(entries, "d'iv").map((e) => e.code)).toEqual(['CI']);
    expect(searchCountries(entries, 'd’iv').map((e) => e.code)).toEqual(['CI']);
    expect(searchCountries(entries, 'e', ['South America']).map((e) => e.code)).toEqual(['PE']);
  });
});
