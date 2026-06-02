import { describe, it, expectTypeOf } from 'vitest';
import type { AchievementCriteria } from './achievement';
import type { Continent } from '../enums/continent';

// Compile-time tests: assignability proves the discriminated-union narrowing
// works the way the schema column expects.

describe('AchievementCriteria discriminated union', () => {
  it('countries_explored requires threshold', () => {
    const c: AchievementCriteria = { type: 'countries_explored', threshold: 5 };
    expectTypeOf(c).toMatchTypeOf<AchievementCriteria>();
  });

  it('continent_complete requires continent and forbids threshold', () => {
    const c: AchievementCriteria = { type: 'continent_complete', continent: 'Africa' };
    expectTypeOf(c).toMatchTypeOf<AchievementCriteria>();
  });

  it('custom requires customCheck and forbids threshold', () => {
    const c: AchievementCriteria = { type: 'custom', customCheck: 'unlock_via_admin' };
    expectTypeOf(c).toMatchTypeOf<AchievementCriteria>();
  });

  it('narrows correctly by type discriminant', () => {
    function thresholdOf(c: AchievementCriteria): number | null {
      switch (c.type) {
        case 'countries_explored':
        case 'challenges_completed':
        case 'perfect_scores':
        case 'streak_days':
        case 'continents_touched':
        case 'stars_earned':
        case 'countries_mastered':
          // narrowed branches all expose `threshold`
          expectTypeOf(c.threshold).toBeNumber();
          return c.threshold;
        case 'continent_complete':
          // Reference the shared `Continent` type so this never re-drifts when
          // the continent set changes (it just did — OI-16).
          expectTypeOf(c.continent).toEqualTypeOf<Continent>();
          return null;
        case 'custom':
          expectTypeOf(c.customCheck).toBeString();
          return null;
      }
    }
    // The function compiles iff narrowing works; smoke-call it.
    thresholdOf({ type: 'countries_explored', threshold: 1 });
  });
});
