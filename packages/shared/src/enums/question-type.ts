// How a question is answered. The first four and `higher_lower` / `odd_one_out`
// are pick-one; `put_in_order` and `map_tap` have their own renderers. An answer
// is always one integer (see game/answers.ts).
export const QUESTION_TYPES = [
  'multiple_choice',
  'true_false',
  'image_identify',
  'flag_match',
  'higher_lower',
  'odd_one_out',
  'put_in_order',
  'map_tap',
] as const;

export type QuestionType = (typeof QUESTION_TYPES)[number];
