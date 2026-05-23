import { describe, it, expect } from 'vitest';
import { LEARNING_PATH_DIFFICULTIES } from './learning-path-difficulty';

describe('LEARNING_PATH_DIFFICULTIES', () => {
  it('has exactly 3 values per arch doc §3', () => {
    expect(LEARNING_PATH_DIFFICULTIES).toHaveLength(3);
  });

  it('orders from easiest to hardest', () => {
    expect(LEARNING_PATH_DIFFICULTIES).toEqual([
      'beginner',
      'intermediate',
      'advanced',
    ]);
  });

  it('has no duplicates', () => {
    expect(new Set(LEARNING_PATH_DIFFICULTIES).size).toBe(
      LEARNING_PATH_DIFFICULTIES.length,
    );
  });
});
