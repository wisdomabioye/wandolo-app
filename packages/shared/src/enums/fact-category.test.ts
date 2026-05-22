import { describe, it, expect } from 'vitest';
import { FACT_CATEGORIES } from './fact-category';

describe('FACT_CATEGORIES', () => {
  it('has exactly the 6 categories defined by 03-ARCH §3 Countries.facts[].category', () => {
    expect(FACT_CATEGORIES).toEqual([
      'geography',
      'history',
      'culture',
      'nature',
      'economy',
      'trivia',
    ]);
  });

  it('has no duplicate entries', () => {
    expect(new Set(FACT_CATEGORIES).size).toBe(FACT_CATEGORIES.length);
  });
});
