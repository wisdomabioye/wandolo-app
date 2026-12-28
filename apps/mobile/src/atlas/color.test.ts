import { describe, expect, it } from 'vitest';
import { oklch } from './color';

describe('oklch', () => {
  it('matches known sRGB colours', () => {
    expect(oklch(1, 0, 0)).toBe('#FFFFFF');
    expect(oklch(0, 0, 0)).toBe('#000000');
    expect(oklch(0.62796, 0.25768, 29.234)).toBe('#FF0000');
  });

  it('eases off chroma that the screen cannot show', () => {
    expect(oklch(0.8, 0.4, 210)).toMatch(/^#[0-9A-F]{6}$/);
    expect(oklch(0.8, 0.4, 210)).not.toBe('#00FFFF');
  });
});
