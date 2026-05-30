// /progress request + response schemas. Per F-04, I-05.

import { z } from 'zod';
import { UserProgressSchema } from '../entities/userProgress';
import { AchievementSchema } from '../entities/achievement';
import { CONTINENTS } from '../../enums/continent';
import { CountrySummarySchema } from './country-summary';

export const PROGRESS_PATHS = {
  explore: '/progress/explore',
  stats: '/progress/stats',
  /** POST → toggle save / note (K-01); GET → paginated saved list (K-02). */
  journal: '/progress/journal',
  /** GET → recent challenge-attempt feed for the Challenge tab (H-00). */
  challengeResults: '/progress/challenge-results',
} as const;

/** Hard cap on the journal note (`07-GAM § Journal` + F-11 spec). */
export const JOURNAL_NOTE_MAX = 100;

/** Fixed size of the Challenge-tab recent-results feed (H-00). Not caller-
 *  controlled — keeps the 30s Redis cache to a single, invalidatable key. */
export const RECENT_CHALLENGE_RESULTS_LIMIT = 20;

// ─── POST /progress/explore ────────────────────────────────────────────────

export const ExploreRequestSchema = z.object({
  /** Either a uuid (countries.id) or an ISO code; route handler resolves. */
  countryId: z.string().min(2).max(36),
  /** True when the client signals "all tabs viewed" — adds +5 XP first time. */
  completed: z.boolean().optional(),
});
export type ExploreRequest = z.infer<typeof ExploreRequestSchema>;

export const ExploreResponseSchema = z.object({
  /** XP awarded by this call (sum of explore + completion bonuses). */
  xpEarned: z.number().int().min(0),
  /** User's new cumulative XP after this call. */
  newXpTotal: z.number().int().min(0),
  /** Current level after the XP award. */
  newLevel: z.number().int().min(1),
  /** True iff this call crossed a level boundary. */
  leveledUp: z.boolean(),
  /** True iff the user's streak ticked (first action of a new calendar day). */
  streakUpdated: z.boolean(),
  /** User's current consecutive-day streak after this call. */
  currentStreak: z.number().int().min(0),
  /** Achievements unlocked by this call (may be empty). */
  unlockedAchievements: z.array(AchievementSchema),
  /** Latest progress row for this country (post-update). */
  progress: UserProgressSchema,
  /** Free-tier slots remaining for the rest of UTC today (F-15).
   *  `null` for premium users or when the daily-cap store is unavailable. */
  dailyExplorationsRemaining: z.number().int().min(0).nullable(),
});
export type ExploreResponse = z.infer<typeof ExploreResponseSchema>;

// ─── GET /progress/stats ───────────────────────────────────────────────────

/** Per-continent count map. All `CONTINENTS` keys present; absent → 0. */
export const CountriesByContinentSchema = z.object(
  Object.fromEntries(
    CONTINENTS.map((c) => [c, z.number().int().min(0)] as const),
  ) as Record<(typeof CONTINENTS)[number], z.ZodNumber>,
);
export type CountriesByContinent = z.infer<typeof CountriesByContinentSchema>;

export const ProgressStatsResponseSchema = z.object({
  xpTotal: z.number().int().min(0),
  level: z.number().int().min(1),
  /** XP needed to reach the next level. `0` at the cap. */
  xpToNextLevel: z.number().int().min(0),
  streakDays: z.number().int().min(0),
  /** Total distinct countries the user has any progress for. */
  countriesExplored: z.number().int().min(0),
  countriesByContinent: CountriesByContinentSchema,
  challengesCompleted: z.number().int().min(0),
  perfectScoresCount: z.number().int().min(0),
  /** Average correct/total across all challenge attempts, 0..1. `0` when none. */
  averageChallengeScore: z.number().min(0).max(1),
  /** Sum of challenge time in minutes (timeSeconds aggregated → minutes). */
  totalTimeExploringMinutes: z.number().int().min(0),
});
export type ProgressStatsResponse = z.infer<typeof ProgressStatsResponseSchema>;

// ─── POST /progress/journal (K-01) ─────────────────────────────────────────

export const JournalToggleRequestSchema = z
  .object({
    countryId: z.string().min(2).max(36),
    /** Pass `null` to clear an existing note; omit to leave unchanged. */
    note: z.string().max(JOURNAL_NOTE_MAX).nullable().optional(),
    /** True → unsaves the country (clears savedToJournal + note). */
    remove: z.boolean().optional(),
  })
  .refine((v) => !(v.remove === true && (v.note !== undefined && v.note !== null)), {
    message: '`note` and `remove: true` cannot be combined.',
    path: ['remove'],
  });
export type JournalToggleRequest = z.infer<typeof JournalToggleRequestSchema>;

export const JournalToggleResponseSchema = z.object({
  /** Refreshed progress row (savedToJournal/note/savedAt reflect the new state). */
  progress: UserProgressSchema,
  /** +3 on first save; 0 on note-edit / remove / re-save. */
  xpEarned: z.number().int().min(0),
  newXpTotal: z.number().int().min(0),
  newLevel: z.number().int().min(1),
  leveledUp: z.boolean(),
});
export type JournalToggleResponse = z.infer<typeof JournalToggleResponseSchema>;

// ─── GET /progress/journal (K-02) ──────────────────────────────────────────

export const JournalEntrySchema = z.object({
  progress: UserProgressSchema,
  /** Minimal country fields the journal card renders. */
  country: CountrySummarySchema,
});
export type JournalEntry = z.infer<typeof JournalEntrySchema>;

export const JournalListResponseSchema = z.object({
  items: z.array(JournalEntrySchema),
  total: z.number().int().min(0),
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
  hasMore: z.boolean(),
});
export type JournalListResponse = z.infer<typeof JournalListResponseSchema>;

// ─── GET /progress/challenge-results (H-00) ────────────────────────────────

/** One past challenge attempt, newest first, with the country it was about. */
export const ChallengeResultEntrySchema = z.object({
  id: z.string().uuid(),
  country: CountrySummarySchema,
  score: z.number().int().min(0),
  totalQuestions: z.number().int().min(1),
  timeSeconds: z.number().int().min(0),
  xpEarned: z.number().int().min(0),
  /** ISO 8601 — server pre-converts the timestamptz column. */
  completedAt: z.string(),
});
export type ChallengeResultEntry = z.infer<typeof ChallengeResultEntrySchema>;

export const ChallengeResultsResponseSchema = z.object({
  results: z.array(ChallengeResultEntrySchema),
});
export type ChallengeResultsResponse = z.infer<typeof ChallengeResultsResponseSchema>;
