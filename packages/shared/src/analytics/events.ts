// Shared PostHog event taxonomy — `07-GAMIFICATION §9 Analytics`. The same
// names live in API + mobile so dashboard queries match across platforms.
//
// Add new events here first, then in the typed map below. No literal event
// names anywhere else in the codebase — drift between platforms would
// silently break analytics rollups.

export const ANALYTICS_EVENTS = {
  // Auth + onboarding
  signed_in: 'signed_in',
  signed_out: 'signed_out',
  account_deleted: 'account_deleted',
  session_restored: 'session_restored',
  // Exploration
  country_viewed: 'country_viewed',
  country_explored: 'country_explored',
  daily_discovery_rotated: 'daily_discovery_rotated',
  daily_limit_reached: 'daily_limit_reached',
  // Challenge
  challenge_started: 'challenge_started',
  challenge_completed: 'challenge_completed',
  // Journal
  journal_saved: 'journal_saved',
  journal_removed: 'journal_removed',
  // Search
  search_performed: 'search_performed',
  // Paths
  path_viewed: 'path_viewed',
  path_completed: 'path_completed',
  // Leaderboard
  leaderboard_viewed: 'leaderboard_viewed',
  leaderboard_rank: 'leaderboard_rank',
  // Achievements
  achievement_unlocked: 'achievement_unlocked',
  // XP / level
  xp_earned: 'xp_earned',
  level_up: 'level_up',
} as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

/** Property types per event. Strict so `track(EVENT, props)` is type-safe. */
export interface AnalyticsEventProps {
  signed_in: { provider: string };
  signed_out: Record<string, never>;
  account_deleted: Record<string, never>;
  session_restored: { idleMs: number };
  country_viewed: { countryId: string };
  country_explored: { countryId: string; isNewExploration: boolean; xpEarned: number };
  daily_discovery_rotated: { date: string; countryCode: string };
  daily_limit_reached: Record<string, never>;
  challenge_started: { countryId: string };
  challenge_completed: { countryId: string; score: number; timeSeconds: number; xpEarned: number };
  journal_saved: { countryId: string };
  journal_removed: { countryId: string };
  search_performed: { queryLength: number };
  path_viewed: { slug: string };
  path_completed: { slug: string };
  leaderboard_viewed: { scope: string };
  leaderboard_rank: { scope: string; rank: number };
  achievement_unlocked: { slug: string };
  xp_earned: { amount: number; source: string };
  level_up: { newLevel: number };
}
