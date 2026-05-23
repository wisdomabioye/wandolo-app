// Per 03-ARCHITECTURE.md §3 Learning Paths — difficulty is a separate
// 3-value scale (not the 5-tier achievements scale): paths describe their
// approximate learning curve.
export const LEARNING_PATH_DIFFICULTIES = [
  'beginner',
  'intermediate',
  'advanced',
] as const;

export type LearningPathDifficulty = (typeof LEARNING_PATH_DIFFICULTIES)[number];
