import { describe, expect, it } from 'vitest';
import {
  applyView,
  lonLatToUnit,
  project,
  screenToLonLat,
  viewTrig,
} from './globe-projection';

const SIZE = 400;
const CENTER = SIZE / 2;

describe('lonLatToUnit', () => {
  it('maps the cardinal points to axes', () => {
    expect(lonLatToUnit(0, 0)).toMatchObject({ x: 1, y: 0, z: 0 });
    const east = lonLatToUnit(90, 0);
    expect(east.y).toBeCloseTo(1);
    const north = lonLatToUnit(0, 90);
    expect(north.z).toBeCloseTo(1);
  });
});

describe('orientation', () => {
  it('puts lon=λ, lat=φ at the disc centre, facing the viewer', () => {
    for (const [lambda, phi] of [
      [0, 0],
      [30, 20],
      [-110, -45],
    ]) {
      const v = applyView(lonLatToUnit(lambda, phi), viewTrig(lambda, phi));
      expect(v.x).toBeCloseTo(1); // facing viewer
      expect(v.y).toBeCloseTo(0);
      expect(v.z).toBeCloseTo(0);
      const p = project(lonLatToUnit(lambda, phi), viewTrig(lambda, phi), SIZE);
      expect(p.sx).toBeCloseTo(CENTER);
      expect(p.sy).toBeCloseTo(CENTER);
      expect(p.front).toBe(true);
    }
  });

  it('marks the antipode of the centre as back-facing', () => {
    const p = project(lonLatToUnit(180, 0), viewTrig(0, 0), SIZE);
    expect(p.front).toBe(false);
    expect(p.vx).toBeCloseTo(-1);
  });
});

describe('screenToLonLat round-trips project', () => {
  it('recovers lon/lat for front-facing points under rotation', () => {
    const lambda = 25;
    const phi = -15;
    const t = viewTrig(lambda, phi);
    for (const [lon, lat] of [
      [25, -15], // centre
      [35, -5],
      [10, -30],
      [40, -25],
    ]) {
      const p = project(lonLatToUnit(lon, lat), t, SIZE);
      expect(p.front).toBe(true);
      const back = screenToLonLat(p.sx, p.sy, SIZE, t);
      expect(back).not.toBeNull();
      expect(back![0]).toBeCloseTo(lon, 4);
      expect(back![1]).toBeCloseTo(lat, 4);
    }
  });

  it('returns null for a tap outside the globe disc', () => {
    expect(screenToLonLat(2, 2, SIZE, viewTrig(0, 0))).toBeNull();
    expect(screenToLonLat(CENTER, CENTER, SIZE, viewTrig(0, 0))).not.toBeNull();
  });
});
