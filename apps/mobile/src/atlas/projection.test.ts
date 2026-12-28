import { describe, expect, it } from 'vitest';
import { lonLatToUnit, project, screenToLonLat, viewTrig } from './projection';

const DISC = { cx: 200, cy: 150, r: 100 };
const at = (lon: number, lat: number, lambda: number, phi: number) =>
  project(...lonLatToUnit(lon, lat), viewTrig(lambda, phi), DISC);

describe('project', () => {
  it('puts lon=λ, lat=φ in the middle of the disc, facing the viewer', () => {
    for (const [lambda, phi] of [[0, 0], [30, 20], [-110, -45]] as const) {
      const p = at(lambda, phi, lambda, phi);
      expect(p.x).toBeCloseTo(DISC.cx);
      expect(p.y).toBeCloseTo(DISC.cy);
      expect(p.depth).toBeCloseTo(1);
    }
  });

  it('marks the far side with negative depth', () => {
    expect(at(180, 0, 0, 0).depth).toBeCloseTo(-1);
  });
});

describe('screenToLonLat', () => {
  it('recovers lon/lat for near-side points', () => {
    const t = viewTrig(25, -15);
    for (const [lon, lat] of [[25, -15], [35, -5], [10, -30]] as const) {
      const p = at(lon, lat, 25, -15);
      const back = screenToLonLat(p.x, p.y, t, DISC)!;
      expect(back[0]).toBeCloseTo(lon, 4);
      expect(back[1]).toBeCloseTo(lat, 4);
    }
  });

  it('returns null off the disc', () => {
    expect(screenToLonLat(2, 2, viewTrig(0, 0), DISC)).toBeNull();
  });
});
