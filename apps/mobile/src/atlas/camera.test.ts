import { describe, expect, it } from 'vitest';
import { clamp, discFor, shortestTurn, viewOfCountry } from './camera';

describe('camera', () => {
  it('centres the disc and scales it with zoom', () => {
    const disc = discFor(300, 500, 2);
    expect([disc.cx, disc.cy]).toEqual([150, 250]);
    expect(disc.r).toBeCloseTo(2 * discFor(300, 500, 1).r);
  });

  it('turns the short way round', () => {
    expect(shortestTurn(170, -170)).toBe(190);
    expect(shortestTurn(-170, 170)).toBe(-190);
    expect(shortestTurn(720, 10)).toBe(730);
  });

  it('zooms closer on small countries, within limits', () => {
    const base = { code: 'XX', name: 'X', continent: 'Asia' as const, center: [10, 20] as [number, number] };
    expect(viewOfCountry({ ...base, radius: 0.1 }).zoom).toBe(4);
    expect(viewOfCountry({ ...base, radius: 80 }).zoom).toBe(1.2);
    expect(clamp(5, 0, 1)).toBe(1);
  });
});
