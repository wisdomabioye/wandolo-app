// Per 03-ARCHITECTURE.md §4. V1 ships multiple_choice / true_false /
// image_identify / flag_match. `map_tap` is deferred to W-05 (V2).
export const V1_QUESTION_TYPES = [
  'multiple_choice',
  'true_false',
  'image_identify',
  'flag_match',
] as const;

export type V1QuestionType = (typeof V1_QUESTION_TYPES)[number];

export const ALL_QUESTION_TYPES = [...V1_QUESTION_TYPES, 'map_tap'] as const;

export type QuestionType = (typeof ALL_QUESTION_TYPES)[number];
