import { describe, it, expect } from 'vitest';
import { V1_QUESTION_TYPES, ALL_QUESTION_TYPES } from './question-type';

describe('question-type enums', () => {
  it('V1_QUESTION_TYPES has the 4 V1 types from 05-FEATURES-V1 §F5', () => {
    expect(V1_QUESTION_TYPES).toEqual([
      'multiple_choice',
      'true_false',
      'image_identify',
      'flag_match',
    ]);
  });

  it('ALL_QUESTION_TYPES adds map_tap on top of V1 (deferred to W-05)', () => {
    expect(ALL_QUESTION_TYPES).toHaveLength(V1_QUESTION_TYPES.length + 1);
    expect(ALL_QUESTION_TYPES).toContain('map_tap');
  });

  it('every V1 type appears in ALL_QUESTION_TYPES', () => {
    for (const t of V1_QUESTION_TYPES) {
      expect(ALL_QUESTION_TYPES).toContain(t);
    }
  });

  it('map_tap is NOT in V1', () => {
    expect(V1_QUESTION_TYPES).not.toContain('map_tap');
  });

  it('ALL_QUESTION_TYPES has no duplicates', () => {
    expect(new Set(ALL_QUESTION_TYPES).size).toBe(ALL_QUESTION_TYPES.length);
  });
});
