// Pure orthographic-globe math, replacing d3-geo FOR THE GLOBE so projection can
// run on the UI thread (in a reanimated worklet) at 60fps. Every function is
// `'worklet'`-tagged so the Skia render worklet can call it; the tag is a no-op
// string under vitest, so the math here is unit-tested as plain JS. The renderer
// (worklet) AND the tap hit-test (JS) share these functions, so what's drawn and
// what's tapped always agree.
//
// Convention: viewer looks down +X, so the disc centre shows lon=λ, lat=φ. A
// world point's view vector is
//   V = R_Y(φ) · R_Z(-λ) · P
// screen = (cx + s·V.y, cy − s·V.z); the point is front-facing when V.x ≥ 0.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Precomputed trig for one orientation — built once per frame, reused per vertex. */
export interface ViewTrig {
  cosL: number;
  sinL: number;
  cosP: number;
  sinP: number;
}

const DEG = Math.PI / 180;

/** Lon/lat (degrees) → unit sphere vector. Done once per vertex at precompute. */
export function lonLatToUnit(lon: number, lat: number): Vec3 {
  'worklet';
  const lo = lon * DEG;
  const la = lat * DEG;
  const cl = Math.cos(la);
  return { x: cl * Math.cos(lo), y: cl * Math.sin(lo), z: Math.sin(la) };
}

export function viewTrig(lambdaDeg: number, phiDeg: number): ViewTrig {
  'worklet';
  const l = lambdaDeg * DEG;
  const p = phiDeg * DEG;
  return { cosL: Math.cos(l), sinL: Math.sin(l), cosP: Math.cos(p), sinP: Math.sin(p) };
}

/** Rotate a world unit vector into view space (V = R_Y(-φ)·R_Z(-λ)·P). */
export function applyView(P: Vec3, t: ViewTrig): Vec3 {
  'worklet';
  const x1 = t.cosL * P.x + t.sinL * P.y;
  const y1 = -t.sinL * P.x + t.cosL * P.y;
  const z1 = P.z;
  return { x: t.cosP * x1 + t.sinP * z1, y: y1, z: -t.sinP * x1 + t.cosP * z1 };
}

/** Screen position + view vector of a world unit vector. `front` is V.x ≥ 0. */
export interface Projected {
  sx: number;
  sy: number;
  vx: number;
  vy: number;
  vz: number;
  front: boolean;
}

export function project(P: Vec3, t: ViewTrig, size: number): Projected {
  'worklet';
  const v = applyView(P, t);
  const s = size / 2 - 1;
  const c = size / 2;
  return { sx: c + s * v.y, sy: c - s * v.z, vx: v.x, vy: v.y, vz: v.z, front: v.x >= 0 };
}

/** Screen point where the edge A→B crosses the visible limb (V.x = 0), pinned
 *  onto the limb circle. Used to clip country outlines at the horizon. */
export function limbScreen(a: Projected, b: Projected, size: number): { sx: number; sy: number } {
  'worklet';
  const denom = a.vx - b.vx || 1;
  const tt = a.vx / denom;
  let y = a.vy + tt * (b.vy - a.vy);
  let z = a.vz + tt * (b.vz - a.vz);
  const m = Math.hypot(y, z) || 1;
  y /= m;
  z /= m;
  const s = size / 2 - 1;
  const c = size / 2;
  return { sx: c + s * y, sy: c - s * z };
}

/** Invert a screen point to lon/lat on the FRONT hemisphere, or null if the tap
 *  is outside the globe disk. Inverse of `project` — used by the tap hit-test so
 *  it agrees with what the worklet drew. */
export function screenToLonLat(
  sx: number,
  sy: number,
  size: number,
  t: ViewTrig,
): [number, number] | null {
  'worklet';
  const s = size / 2 - 1;
  const c = size / 2;
  const Y = (sx - c) / s; // = V.y
  const Z = (c - sy) / s; // = V.z
  const r2 = Y * Y + Z * Z;
  if (r2 > 1) return null; // outside the disk
  const X = Math.sqrt(1 - r2); // front hemisphere (V.x ≥ 0)
  // P = R_Z(λ)·R_Y(-φ)·V  (inverse of R_Y(φ)·R_Z(-λ))
  const a = t.cosP * X - t.sinP * Z;
  const b = Y;
  const cc = t.sinP * X + t.cosP * Z;
  const px = t.cosL * a - t.sinL * b;
  const py = t.sinL * a + t.cosL * b;
  const pz = cc;
  const lon = Math.atan2(py, px) / DEG;
  const lat = Math.asin(Math.max(-1, Math.min(1, pz))) / DEG;
  return [lon, lat];
}
