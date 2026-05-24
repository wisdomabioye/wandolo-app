import { describe, expect, it } from 'vitest';
import { formatCompactNumber, formatNumber } from './number';

describe('formatNumber', () => {
  it('adds grouping separators in en-US', () => {
    expect(formatNumber(1234567, 'en-US')).toBe('1,234,567');
  });
});

describe('formatCompactNumber', () => {
  it('compacts thousands and millions', () => {
    expect(formatCompactNumber(1500, 'en-US')).toMatch(/1\.5K/i);
    expect(formatCompactNumber(12_300_000, 'en-US')).toMatch(/12\.3M/i);
  });
});
