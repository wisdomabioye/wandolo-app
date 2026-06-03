import { describe, expect, it } from 'vitest';
import { clampScale, clampTranslate, screenToContent } from './viewport';

describe('screenToContent', () => {
  it('inverts scale·content + translate', () => {
    const scale = 2;
    const tx = 30;
    const ty = -10;
    // forward: a content point → screen, then invert should recover it.
    for (const [cx, cy] of [
      [0, 0],
      [50, 80],
      [-20, 200],
    ]) {
      const sx = scale * cx + tx;
      const sy = scale * cy + ty;
      const [bx, by] = screenToContent(sx, sy, scale, tx, ty);
      expect(bx).toBeCloseTo(cx);
      expect(by).toBeCloseTo(cy);
    }
  });
});

describe('clampTranslate', () => {
  it('pins translation to 0 at scale 1', () => {
    expect(clampTranslate(50, -30, 1, 100, 200)).toEqual([0, 0]);
  });

  it('keeps the scaled content covering the viewport', () => {
    // scale 2, width 100 → tx ∈ [-100, 0]
    expect(clampTranslate(-50, -120, 2, 100, 200)).toEqual([-50, -120]);
    expect(clampTranslate(40, 40, 2, 100, 200)).toEqual([0, 0]); // can't expose left/top gap
    expect(clampTranslate(-500, -500, 2, 100, 200)).toEqual([-100, -200]); // can't expose right/bottom
  });
});

describe('clampScale', () => {
  it('clamps to the range', () => {
    expect(clampScale(0.5, 1, 6)).toBe(1);
    expect(clampScale(3, 1, 6)).toBe(3);
    expect(clampScale(99, 1, 6)).toBe(6);
  });
});
