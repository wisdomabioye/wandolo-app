// The player's progress — the only user data there is. It lives on the device.
//
// Keys are stable content identifiers (country code, question / achievement /
// path slug), never generated ids. Counters (countries explored, perfect
// scores, …) are derived from these records rather than stored, so they can't
// drift and an imported backup is always self-consistent.

import { z } from 'zod';

export const PROGRESS_STATE_VERSION = 1;

const isoDate = z.string().datetime();

export const CountryProgressSchema = z.object({
  firstExploredAt: isoDate,
  lastVisitedAt: isoDate,
  completed: z.boolean(),
  savedToJournal: z.boolean(),
  journalNote: z.string().max(100).nullable(),
  /** First time ever saved. Kept on removal so re-saving earns no XP. */
  journalSavedAt: isoDate.nullable(),
});
export type CountryProgress = z.infer<typeof CountryProgressSchema>;

export const ChallengeAttemptSchema = z.object({
  countryCode: z.string(),
  score: z.number().int().min(0),
  totalQuestions: z.number().int().min(1),
  timeSeconds: z.number().int().min(0),
  xpEarned: z.number().int().min(0),
  completedAt: isoDate,
  questionSlugs: z.array(z.string()),
  level: z.enum(['standard', 'hard', 'expert']).default('standard'),
});
export type ChallengeAttempt = z.infer<typeof ChallengeAttemptSchema>;

export const WeeklyAttemptSchema = z.object({
  score: z.number().int().min(0),
  totalQuestions: z.number().int().min(0),
  xpEarned: z.number().int().min(0),
  completedAt: isoDate,
});

/** What the player has shown they know about one question. */
export const AnswerRecordSchema = z.object({
  lastCorrect: z.boolean(),
  /** Set once the question has been answered wrong; only those are reviewed. */
  missed: z.boolean(),
  /** Spaced-repetition step: 0 after a miss, up one each time it's right when due. */
  box: z.number().int().min(0),
  dueAt: isoDate,
});
export type AnswerRecord = z.infer<typeof AnswerRecordSchema>;

/** The guesses at one day's puzzle; see `puzzle.ts`. */
export const PuzzleRecordSchema = z.object({
  /** Kept, so that new content can't change a puzzle under way. */
  code: z.string(),
  flag: z.array(z.string()),
  map: z.array(z.string()),
});
export type PuzzleRecord = z.infer<typeof PuzzleRecordSchema>;

export const PlaceStatusSchema = z.enum(['been', 'wanted']);
export type PlaceStatus = z.infer<typeof PlaceStatusSchema>;

/** A country on the player's own map; see `places.ts`. */
export const PlaceRecordSchema = z.object({
  status: PlaceStatusSchema,
  /** When each mark was first given, so a later one leaves earlier years be. */
  marked: z.record(PlaceStatusSchema, isoDate).default({}),
});

export const ProgressStateSchema = z.object({
  version: z.literal(PROGRESS_STATE_VERSION),
  xpTotal: z.number().int().min(0),
  streakDays: z.number().int().min(0),
  streakLastDate: isoDate.nullable(),
  countries: z.record(CountryProgressSchema),
  attempts: z.array(ChallengeAttemptSchema),
  achievements: z.record(isoDate),
  paths: z.record(isoDate),
  weekly: z.record(WeeklyAttemptSchema),
  /** Keyed by question slug. */
  answers: z.record(AnswerRecordSchema).default({}),
  /** Keyed by country code and question kind; see `trainer.ts`. */
  trainer: z.record(AnswerRecordSchema).default({}),
  /** Keyed by UTC date, YYYY-MM-DD. */
  puzzles: z.record(PuzzleRecordSchema).default({}),
  /** Keyed by country code. */
  places: z.record(PlaceRecordSchema).default({}),
});
export type ProgressState = z.infer<typeof ProgressStateSchema>;

export function emptyProgress(): ProgressState {
  return {
    version: PROGRESS_STATE_VERSION,
    xpTotal: 0,
    streakDays: 0,
    streakLastDate: null,
    countries: {},
    attempts: [],
    achievements: {},
    paths: {},
    weekly: {},
    answers: {},
    trainer: {},
    puzzles: {},
    places: {},
  };
}
