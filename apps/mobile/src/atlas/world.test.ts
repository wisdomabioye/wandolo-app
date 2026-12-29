import { describe, expect, it } from 'vitest';
import { loadWorld } from './world';

const world = loadWorld();

describe('atlas world', () => {
  it('knows every country on the map, small states included', () => {
    for (const code of ['SG', 'MT', 'BH', 'NG', 'FR', 'MV']) expect(world.countries.has(code)).toBe(true);
    expect(world.countries.size).toBeLessThan(256);
  });

  it('has no hole where the source draws an area apart', () => {
    expect(world.countryAt([44.06, 9.56], 0)?.code).toBe('SO'); // Hargeisa
    expect(world.countryAt([33.32, 35.34], 0)?.code).toBe('CY'); // Kyrenia
  });

  it('looks at the mainland, not the average of far-flung parts', () => {
    const [lon, lat] = world.countries.get('FR')!.center;
    expect(lon).toBeGreaterThan(-5);
    expect(lat).toBeGreaterThan(40);
  });

  it('finds a country by point, snapping to nearby small states', () => {
    expect(world.countryAt([8, 9.5], 1)?.code).toBe('NG');
    const [lon, lat] = world.countries.get('SG')!.center;
    expect(world.countryAt([lon + 0.5, lat - 0.5], 2)?.code).toBe('SG');
    expect(world.countryAt([-35, -40], 1)).toBeNull();
  });

  it('keeps a tap on a large country from going to a speck inside it', () => {
    const [lon, lat] = world.countries.get('SM')!.center;
    expect(world.countryAt([lon, lat], 3)?.code).toBe('SM');
    expect(world.countryAt([lon - 1.5, lat], 3)?.code).toBe('IT');
  });

  it('never lets a larger neighbour or a distant speck take a tap on land', () => {
    expect(world.countryAt([5, 48.6], 5)?.code).toBe('FR'); // near Luxembourg
    expect(world.countryAt([30.5, -1], 4)?.code).toBe('UG'); // near Rwanda
    expect(world.countryAt([106.7, 10.9], 5)?.code).toBe('VN'); // beside Cambodia
  });

  it('passes over countries that are turned down', () => {
    const [lon, lat] = world.countries.get('SG')!.center;
    const notSingapore = (code: string) => code !== 'SG';
    expect(world.countryAt([lon + 0.5, lat - 0.5], 2, notSingapore)).toBeNull();
    expect(world.countryAt([8, 9.5], 1, (code) => code !== 'NG')).toBeNull();
  });
});
