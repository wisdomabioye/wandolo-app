import { describe, it, expect } from 'vitest';
import { QUESTION_TYPES } from './question-type';

describe('QUESTION_TYPES', () => {
  it('has no duplicates', () => {
    expect(new Set(QUESTION_TYPES).size).toBe(QUESTION_TYPES.length);
  });
});
