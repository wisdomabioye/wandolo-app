import { describe, it, expect } from 'vitest';
import { lightTheme, darkTheme } from './themes';
import { colors } from './tokens';

describe('AppTheme composition', () => {
  it('lightTheme.colors === colors.light (same reference)', () => {
    expect(lightTheme.colors).toBe(colors.light);
  });

  it('darkTheme.colors === colors.dark (same reference)', () => {
    expect(darkTheme.colors).toBe(colors.dark);
  });

  it('both themes carry the same non-color sub-objects (single source of truth)', () => {
    expect(lightTheme.spacing).toBe(darkTheme.spacing);
    expect(lightTheme.radius).toBe(darkTheme.radius);
    expect(lightTheme.typography).toBe(darkTheme.typography);
    expect(lightTheme.shadows).toBe(darkTheme.shadows);
  });

  it('themes have identical shape (top-level keys)', () => {
    expect(Object.keys(lightTheme).sort()).toEqual(Object.keys(darkTheme).sort());
  });
});
