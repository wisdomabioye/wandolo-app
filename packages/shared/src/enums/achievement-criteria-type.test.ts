import { describe, it, expect } from 'vitest';
import { ACHIEVEMENT_CRITERIA_TYPES } from './achievement-criteria-type';

describe('ACHIEVEMENT_CRITERIA_TYPES', () => {
  it('has exactly 7 types per B.md §B-05', () => {
    expect(ACHIEVEMENT_CRITERIA_TYPES).toHaveLength(7);
  });

  it('contains all V1-used criteria types', () => {
    // V1 (A1-A10): countries_explored, challenges_completed, perfect_scores,
    // streak_days, continents_touched
    for (const t of [
      'countries_explored',
      'challenges_completed',
      'perfect_scores',
      'streak_days',
      'continents_touched',
    ]) {
      expect(ACHIEVEMENT_CRITERIA_TYPES).toContain(t);
    }
  });

  it('contains V2 candidates (continent_complete, custom)', () => {
    expect(ACHIEVEMENT_CRITERIA_TYPES).toContain('continent_complete');
    expect(ACHIEVEMENT_CRITERIA_TYPES).toContain('custom');
  });

  it('has no duplicates', () => {
    expect(new Set(ACHIEVEMENT_CRITERIA_TYPES).size).toBe(
      ACHIEVEMENT_CRITERIA_TYPES.length,
    );
  });
});
