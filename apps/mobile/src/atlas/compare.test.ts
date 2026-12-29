import { geoArea } from 'd3-geo';
import { describe, expect, it } from 'vitest';
import { viewOfBoth } from './camera';
import { membersOf } from './collections';
import { formatArea, sizeVerdict } from './compare';
import { nearMainland } from './geometry';
import { silhouettes } from './silhouette';
import { loadWorld } from './world';

const world = loadWorld();
const shape = (code: string) =>
  nearMainland(world.features.filter((f) => f.properties.code === code));
/** Width of a path's points. */
const widthOf = (path: string) => {
  const xs = [...path.matchAll(/(-?[\d.]+),-?[\d.]+/g)].map((m) => Number(m[1]));
  return Math.max(...xs) - Math.min(...xs);
};

describe('comparing sizes', () => {
  it('says which is larger and by how much', () => {
    const nigeria = { name: 'Nigeria', areaKm2: 923768 };
    expect(sizeVerdict(nigeria, { name: 'Brazil', areaKm2: 8515767 })).toBe(
      'Brazil is about 9.2 times the size of Nigeria.',
    );
    expect(sizeVerdict(nigeria, { name: 'Egypt', areaKm2: 1002450 })).toBe(
      'Nigeria and Egypt are about the same size.',
    );
    expect(sizeVerdict(nigeria, { name: 'Ghana' })).toBeNull();
  });

  it('keeps the decimals only of tiny areas', () => {
    expect(formatArea(2.08)).toBe('2.1 km²');
    expect(formatArea(923768.4)).toBe('923,768 km²');
  });

  it('keeps nearby parts of a country and leaves out far-off ones', () => {
    const reach = (code: string) =>
      Math.min(...shape(code).map((p) => geoArea({ type: 'Polygon', coordinates: p })));
    expect(reach('FR')).toBeGreaterThan(0);
    // French Guiana is left out; Japan keeps more than its main island.
    expect(shape('FR').every((p) => p[0]![0]![0]! > -20)).toBe(true);
    expect(shape('JP').length).toBeGreaterThan(1);
  });

  it('draws both at one scale, inside the box', () => {
    const [brazil, nigeria] = silhouettes([shape('BR'), shape('NG')], 300, 200).map((o) => o.path);
    expect(widthOf(brazil!)).toBeGreaterThan(2.5 * widthOf(nigeria!));
    expect(widthOf(brazil!)).toBeLessThanOrEqual(300.5);
  });

  it('keeps chains of islands whole', () => {
    // Indonesian New Guinea, and Kiribati's eastern islands across the date line.
    expect(shape('ID').some((p) => p[0]!.some(([lon]) => lon! > 138))).toBe(true);
    expect(shape('KI').some((p) => p[0]![0]![0]! < 0)).toBe(true);
    expect(shape('US').some((p) => p[0]![0]![1]! > 60)).toBe(true);
  });

  it('marks a country too small to see beside a huge one', () => {
    const [russia, vatican] = silhouettes([shape('RU'), shape('VA')], 300, 200);
    expect([russia.speck, vatican.speck]).toEqual([false, true]);
  });

  it('gives Morocco the outline its area measures', () => {
    const southern = shape('MA').flatMap((p) => p[0]!.map(([, lat]) => lat!));
    expect(Math.min(...southern)).toBeGreaterThan(27.6);
  });

  it('looks between two countries, further out the further apart they are', () => {
    const at = (code: string) => world.countries.get(code)!;
    expect(viewOfBoth(at('FR'), at('DE')).zoom).toBeGreaterThan(
      viewOfBoth(at('FR'), at('JP')).zoom,
    );
  });
});

describe('collections', () => {
  it('lists members that are known and on the map, by name', () => {
    const entry = (code: string, name: string) =>
      [code, { code, name, continent: 'Asia' as const, flagUrl: null }] as const;
    const entries = new Map([entry('JP', 'Japan'), entry('IN', 'India'), entry('ZZ', 'Nowhere')]);
    const collection = {
      slug: 's',
      title: 't',
      description: 'd',
      countryCodes: ['JP', 'ZZ', 'IN', 'QQ'],
      sortOrder: 1,
    };
    expect(membersOf(collection, entries, world.countries).map((e) => e.code)).toEqual(['IN', 'JP']);
  });
});
