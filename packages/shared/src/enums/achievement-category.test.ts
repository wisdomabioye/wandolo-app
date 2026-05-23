import { describe, it, expect } from 'vitest';
import { ACHIEVEMENT_CATEGORIES } from './achievement-category';

describe('ACHIEVEMENT_CATEGORIES', () => {
  it('has exactly 5 values per B.md §B-05', () => {
    expect(ACHIEVEMENT_CATEGORIES).toHaveLength(5);
  });

  it('contains all expected categories', () => {
    for (const c of ['exploration', 'challenges', 'streaks', 'milestones', 'social']) {
      expect(ACHIEVEMENT_CATEGORIES).toContain(c);
    }
  });

  it('has no duplicates', () => {
    expect(new Set(ACHIEVEMENT_CATEGORIES).size).toBe(ACHIEVEMENT_CATEGORIES.length);
  });
});
