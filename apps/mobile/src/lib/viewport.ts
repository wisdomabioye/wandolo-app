// Pan/zoom viewport math for the journal map. A content point (the unzoomed
// projected map) maps to screen via  screen = scale·content + translate, so the
// inverse (screen → content) is what the tap hit-test needs. `'worklet'`-tagged
// so the gesture handlers can use them on the UI thread; no-op under vitest, so
// the math is unit-tested as plain JS.

/** Screen point → content point (inverse of `scale·c + t`). */
export function screenToContent(
  sx: number,
  sy: number,
  scale: number,
  tx: number,
  ty: number,
): [number, number] {
  'worklet';
  return [(sx - tx) / scale, (sy - ty) / scale];
}

/** Clamp the translation so the scaled content can't be panned off the viewport.
 *  At scale 1 this pins translation to 0 (the fitted map can't move). */
export function clampTranslate(
  tx: number,
  ty: number,
  scale: number,
  width: number,
  height: number,
): [number, number] {
  'worklet';
  const minTx = width * (1 - scale);
  const minTy = height * (1 - scale);
  return [Math.min(0, Math.max(minTx, tx)), Math.min(0, Math.max(minTy, ty))];
}

/** Clamp a zoom level to the allowed range. */
export function clampScale(scale: number, min: number, max: number): number {
  'worklet';
  return Math.min(max, Math.max(min, scale));
}
