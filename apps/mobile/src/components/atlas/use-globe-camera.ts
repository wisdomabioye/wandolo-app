// The globe's camera: drag with momentum, pinch to zoom, idle spin and
// fly-to. Everything runs on the UI thread.

import { useEffect } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import {
  Easing,
  cancelAnimation,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withDecay,
  withTiming,
} from 'react-native-reanimated';
import { MAX_TILT, MAX_ZOOM, MIN_ZOOM, clamp, discFor, shortestTurn } from '@/atlas/camera';
import { DEG } from '@/atlas/projection';
import type { CameraTarget } from '@/atlas/types';

const START: CameraTarget = { lon: 15, lat: 15, zoom: 1 };
const SPIN_DEG_PER_MS = 0.004;
/** How long after the last touch the idle spin resumes. */
const SPIN_AFTER_MS = 6000;
const FLIGHT = { duration: 900, easing: Easing.inOut(Easing.cubic) };

export function useGlobeCamera({
  width,
  height,
  focus,
  spin,
  inScroll,
}: {
  width: number;
  height: number;
  focus: CameraTarget | null;
  spin: boolean;
  /** Leave vertical drags to the surrounding scroll view. */
  inScroll: boolean;
}) {
  const start = focus ?? START;
  const lon = useSharedValue(start.lon);
  const lat = useSharedValue(start.lat);
  const zoom = useSharedValue(start.zoom);
  const idleMs = useSharedValue(SPIN_AFTER_MS);
  const pinchStart = useSharedValue(1);
  const reducedMotion = useReducedMotion();
  const spinning = spin && !reducedMotion;

  useEffect(() => {
    if (!focus) return;
    idleMs.value = 0;
    lon.value = withTiming(shortestTurn(lon.value, focus.lon), FLIGHT);
    lat.value = withTiming(clamp(focus.lat, -MAX_TILT, MAX_TILT), FLIGHT);
    zoom.value = withTiming(focus.zoom, FLIGHT);
  }, [focus, idleMs, lon, lat, zoom]);

  useFrameCallback(({ timeSincePreviousFrame }) => {
    const dt = timeSincePreviousFrame ?? 16;
    idleMs.value += dt;
    if (spinning && idleMs.value > SPIN_AFTER_MS) lon.value += dt * SPIN_DEG_PER_MS;
  });

  /** Degrees the surface turns per dragged pixel, so it stays under the finger. */
  const degPerPx = () => {
    'worklet';
    return 1 / (discFor(width, height, zoom.value).r * DEG);
  };

  const hold = () => {
    'worklet';
    idleMs.value = 0;
    cancelAnimation(lon);
    cancelAnimation(lat);
    cancelAnimation(zoom);
  };

  const pan = Gesture.Pan()
    .maxPointers(1)
    .onChange((e) => {
      idleMs.value = 0;
      lon.value -= e.changeX * degPerPx();
      lat.value = clamp(lat.value + e.changeY * degPerPx(), -MAX_TILT, MAX_TILT);
    })
    .onEnd((e) => {
      lon.value = withDecay({ velocity: -e.velocityX * degPerPx() });
      lat.value = withDecay({
        velocity: e.velocityY * degPerPx(),
        clamp: [-MAX_TILT, MAX_TILT],
      });
    });
  // In a scrolling page a touch may turn out to be a scroll, so the globe is only
  // held still once the drag is its own.
  if (inScroll) pan.activeOffsetX([-10, 10]).failOffsetY([-10, 10]).onStart(hold);
  else pan.onBegin(hold);

  const pinch = Gesture.Pinch()
    .onStart(() => {
      hold();
      pinchStart.value = zoom.value;
    })
    .onUpdate((e) => {
      idleMs.value = 0;
      zoom.value = clamp(pinchStart.value * e.scale, MIN_ZOOM, MAX_ZOOM);
    });

  return { lon, lat, zoom, gesture: Gesture.Simultaneous(pan, pinch), degPerPx };
}

export type GlobeCamera = ReturnType<typeof useGlobeCamera>;
