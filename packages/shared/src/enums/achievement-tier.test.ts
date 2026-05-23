import { describe, it, expect } from 'vitest';
import { ACHIEVEMENT_TIERS } from './achievement-tier';

describe('ACHIEVEMENT_TIERS', () => {
  it('has exactly 5 tiers per B.md §B-05', () => {
    expect(ACHIEVEMENT_TIERS).toHaveLength(5);
  });

  it('orders from lowest to highest', () => {
    expect(ACHIEVEMENT_TIERS).toEqual([
      'bronze',
      'silver',
      'gold',
      'platinum',
      'diamond',
    ]);
  });

  it('has no duplicates', () => {
    expect(new Set(ACHIEVEMENT_TIERS).size).toBe(ACHIEVEMENT_TIERS.length);
  });
});
