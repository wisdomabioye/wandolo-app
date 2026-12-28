// Orthographic globe math: placing points and reading taps. The land itself is
// drawn by components/atlas/globe-shader.ts, which applies the same inverse as
// screenToLonLat on the graphics chip.
// The 'worklet' tag is an inert string under vitest.
//
// The viewer looks down +X: the middle of the disc shows lon=λ, lat=φ.
//   V = R_Y(φ) · R_Z(-λ) · P,  screen = (cx + r·V.y, cy − r·V.z),  front: V.x ≥ 0

/** Precomputed trig for one orientation: built once per frame. */
export interface ViewTrig {
  cosL: number;
  sinL: number;
  cosP: number;
  sinP: number;
}

/** The globe's disc on the canvas. */
export interface Disc {
  cx: number;
  cy: number;
  r: number;
}

export const DEG = Math.PI / 180;

/** Lon/lat in degrees → unit sphere vector. */
export function lonLatToUnit(lon: number, lat: number): [number, number, number] {
  'worklet';
  const lo = lon * DEG;
  const la = lat * DEG;
  const cl = Math.cos(la);
  return [cl * Math.cos(lo), cl * Math.sin(lo), Math.sin(la)];
}

export function viewTrig(lambda: number, phi: number): ViewTrig {
  'worklet';
  const l = lambda * DEG;
  const p = phi * DEG;
  return { cosL: Math.cos(l), sinL: Math.sin(l), cosP: Math.cos(p), sinP: Math.sin(p) };
}

/** Where a unit vector lands: `depth` (V.x) is negative on the far side. */
export function project(
  x: number,
  y: number,
  z: number,
  t: ViewTrig,
  d: Disc,
): { x: number; y: number; depth: number } {
  'worklet';
  const x1 = t.cosL * x + t.sinL * y;
  const vy = -t.sinL * x + t.cosL * y;
  return {
    x: d.cx + d.r * vy,
    y: d.cy - d.r * (-t.sinP * x1 + t.cosP * z),
    depth: t.cosP * x1 + t.sinP * z,
  };
}

/** The lon/lat under a screen point on the near side, or null off the disc. */
export function screenToLonLat(
  sx: number,
  sy: number,
  t: ViewTrig,
  d: Disc,
): [number, number] | null {
  'worklet';
  const vy = (sx - d.cx) / d.r;
  const vz = (d.cy - sy) / d.r;
  const r2 = vy * vy + vz * vz;
  if (r2 > 1) return null;
  const vx = Math.sqrt(1 - r2);
  const a = t.cosP * vx - t.sinP * vz;
  const x = t.cosL * a - t.sinL * vy;
  const y = t.sinL * a + t.cosL * vy;
  const z = t.sinP * vx + t.cosP * vz;
  return [Math.atan2(y, x) / DEG, Math.asin(Math.max(-1, Math.min(1, z))) / DEG];
}
