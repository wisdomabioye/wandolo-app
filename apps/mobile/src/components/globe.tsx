// Interactive globe (G-03, per ADR-0004). Projection runs ENTIRELY on the UI
// thread: the pan gesture writes rotation to a shared value, and a Skia worklet
// (useDerivedValue) reprojects all countries + rebuilds the paths every frame —
// React is never involved during a drag, so it's not bound by the JS thread.
//
// The projection math lives in lib/globe-projection.ts (pure, unit-tested, shared
// with the tap hit-test so draw + tap agree). The per-vertex forward projection
// is INLINED in the worklet below (mirrors applyView/project there) to stay
// allocation-free on the hot path — ~4k vertices/frame.
//
// Limb clipping: country outlines crossing the horizon are pinned to the limb
// circle; a disk clip is the safety net. Needs device verification — see
// docs/native-map-globe-setup.md.

import { useEffect, useMemo } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { Canvas, Circle, Group, Path, Skia, type SkPath } from '@shopify/react-native-skia';
import { geoContains } from 'd3-geo';
import { useUnistyles } from 'react-native-unistyles';
import type { CountryFeature, GlobeRotation } from '@/lib/globe-geo';
import { lonLatToUnit, screenToLonLat, viewTrig } from '@/lib/globe-projection';

export interface GlobeProps {
  size: number;
  features: readonly CountryFeature[];
  /** ISO-2 codes to highlight (e.g. visited / explorable countries). */
  highlighted?: readonly string[];
  rotation?: GlobeRotation;
  onSelectCountry?: (code: string) => void;
}

const ROTATE_SENSITIVITY = 0.3; // degrees of rotation per px dragged
const DEG = Math.PI / 180;

/** One country as unit-sphere geometry: rings flattened to [x,y,z, x,y,z, …]. */
interface GlobeCountry {
  highlighted: boolean;
  rings: number[][];
}

/** Precompute (JS, once per features/highlight change): lon/lat → unit vectors. */
function buildGlobeGeometry(
  features: readonly CountryFeature[],
  highlightedSet: ReadonlySet<string>,
): GlobeCountry[] {
  const out: GlobeCountry[] = [];
  for (const f of features) {
    const polys =
      f.geometry.type === 'Polygon'
        ? [f.geometry.coordinates]
        : f.geometry.type === 'MultiPolygon'
          ? f.geometry.coordinates
          : null;
    if (!polys) continue;
    const rings: number[][] = [];
    for (const poly of polys) {
      for (const ring of poly) {
        const flat: number[] = [];
        for (const [lon, lat] of ring) {
          const u = lonLatToUnit(lon, lat);
          flat.push(u.x, u.y, u.z);
        }
        rings.push(flat);
      }
    }
    out.push({ highlighted: highlightedSet.has(f.properties.code.toUpperCase()), rings });
  }
  return out;
}

/** Worklet: reproject every vertex for (lambda, phi) and build the merged base +
 *  highlight Skia paths. Allocation-free per vertex; the forward projection
 *  mirrors lib/globe-projection.ts `applyView`/`project` (kept tested there). */
function buildLayers(
  geometry: GlobeCountry[],
  lambda: number,
  phi: number,
  size: number,
): { base: SkPath; hi: SkPath } {
  'worklet';
  const l = lambda * DEG;
  const p = phi * DEG;
  const cosL = Math.cos(l);
  const sinL = Math.sin(l);
  const cosP = Math.cos(p);
  const sinP = Math.sin(p);
  const s = size / 2 - 1;
  const c = size / 2;
  const base = Skia.Path.Make();
  const hi = Skia.Path.Make();

  for (let ci = 0; ci < geometry.length; ci++) {
    const country = geometry[ci];
    const path = country.highlighted ? hi : base;
    const rings = country.rings;
    for (let ri = 0; ri < rings.length; ri++) {
      const r = rings[ri];
      let pVx = 0;
      let pVy = 0;
      let pVz = 0;
      let pSx = 0;
      let pSy = 0;
      let pFront = false;
      let has = false;
      let pen = false;
      for (let i = 0; i < r.length; i += 3) {
        const x1 = cosL * r[i] + sinL * r[i + 1];
        const y1 = -sinL * r[i] + cosL * r[i + 1];
        const z1 = r[i + 2];
        const vx = cosP * x1 + sinP * z1;
        const vy = y1;
        const vz = -sinP * x1 + cosP * z1;
        const sx = c + s * vy;
        const sy = c - s * vz;
        const front = vx >= 0;

        if (!has) {
          has = true;
          if (front) {
            path.moveTo(sx, sy);
            pen = true;
          }
        } else if (pFront && front) {
          if (!pen) {
            path.moveTo(pSx, pSy);
            pen = true;
          }
          path.lineTo(sx, sy);
        } else if (pFront !== front) {
          // Crossing the horizon — pin the crossing onto the limb circle.
          const tt = pVx / (pVx - vx || 1);
          let by = pVy + tt * (vy - pVy);
          let bz = pVz + tt * (vz - pVz);
          const m = Math.sqrt(by * by + bz * bz) || 1;
          by /= m;
          bz /= m;
          const lx = c + s * by;
          const ly = c - s * bz;
          if (front) {
            // back → front: enter at the limb, then continue to the front point.
            if (!pen) {
              path.moveTo(lx, ly);
              pen = true;
            } else {
              path.lineTo(lx, ly);
            }
            path.lineTo(sx, sy);
          } else {
            // front → back: walk out to the limb, then lift.
            if (!pen) {
              path.moveTo(pSx, pSy);
              pen = true;
            }
            path.lineTo(lx, ly);
          }
        }
        pVx = vx;
        pVy = vy;
        pVz = vz;
        pSx = sx;
        pSy = sy;
        pFront = front;
      }
      if (pen) path.close();
    }
  }
  return { base, hi };
}

export function Globe({
  size,
  features,
  highlighted = [],
  rotation = { lambda: 0, phi: -20 },
  onSelectCountry,
}: GlobeProps): React.ReactElement {
  const { theme } = useUnistyles();
  const rot = useSharedValue<GlobeRotation>(rotation);

  const highlightSet = useMemo(
    () => new Set(highlighted.map((c) => c.toUpperCase())),
    [highlighted],
  );
  const geometry = useMemo(
    () => buildGlobeGeometry(features, highlightSet),
    [features, highlightSet],
  );
  const geo = useSharedValue<GlobeCountry[]>(geometry);
  useEffect(() => {
    geo.value = geometry;
  }, [geometry, geo]);

  // Reproject + rebuild on the UI thread whenever rotation changes — 60fps,
  // React-free. Two thin derived values expose the paths to <Path>.
  const built = useDerivedValue(() => buildLayers(geo.value, rot.value.lambda, rot.value.phi, size));
  const basePath = useDerivedValue(() => built.value.base);
  const highlightPath = useDerivedValue(() => built.value.hi);

  // Disk clip — safety net so nothing draws outside the globe at the limb.
  const clip = useMemo(() => {
    const p = Skia.Path.Make();
    p.addCircle(size / 2, size / 2, size / 2 - 1);
    return p;
  }, [size]);

  const drag = Gesture.Pan().onChange((e) => {
    'worklet';
    // "Grab the surface": drag moves the geography under the finger — so drag
    // right rotates west (λ down) and drag down tilts north up (φ up).
    rot.value = {
      lambda: rot.value.lambda - e.changeX * ROTATE_SENSITIVITY,
      phi: Math.max(-90, Math.min(90, rot.value.phi + e.changeY * ROTATE_SENSITIVITY)),
    };
  });

  // Tap stays on the JS thread — invert the screen point with the SAME math the
  // worklet drew with, then d3 `geoContains` picks the country.
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((e) => {
      const lonLat = screenToLonLat(e.x, e.y, size, viewTrig(rot.value.lambda, rot.value.phi));
      if (!lonLat) return;
      for (const f of features) {
        if (geoContains(f, lonLat)) {
          onSelectCountry?.(f.properties.code);
          return;
        }
      }
    });

  return (
    <GestureDetector gesture={Gesture.Simultaneous(drag, tap)}>
      <Canvas style={{ width: size, height: size }}>
        <Circle cx={size / 2} cy={size / 2} r={size / 2 - 1} color={theme.colors.surface.inset} />
        <Group clip={clip}>
          <Path path={basePath} color={theme.colors.surface.background} style="fill" />
          <Path path={highlightPath} color={theme.colors.brand.primary} style="fill" />
          <Path path={basePath} color={theme.colors.content.tertiary} style="stroke" strokeWidth={0.5} />
          <Path
            path={highlightPath}
            color={theme.colors.content.tertiary}
            style="stroke"
            strokeWidth={0.5}
          />
        </Group>
        {/* Crisp circumference on top of the clipped land, so the globe reads as
            a defined sphere even where coastline meets the limb. */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={size / 2 - 1}
          color={theme.colors.content.tertiary}
          style="stroke"
          strokeWidth={1}
        />
      </Canvas>
    </GestureDetector>
  );
}
