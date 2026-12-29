// XP rules per `07-GAMIFICATION §2`. Single source of truth shared by API
// (award) and mobile (display "+10 XP" toasts pre-server-confirm).
//
// I-01.

/** Action keys — one row per XP-award table entry. */
export const XP_RULES = {
  /** First-time exploration of a country. */
  exploreNewCountry: 10,
  /** First time `userProgress.completed` flips to true (all tabs viewed). */
  completeCountryProfile: 5,
  /** Per-attempt challenge XP, indexed by correct-count 0..5. */
  challengeByScore: [10, 10, 20, 20, 25, 30] as const,
  /** Once-per-day login bonus (first action of the day). */
  dailyLogin: 5,
  /** Streak bonuses — `+2` at 3..6 days, `+5` at 7..29, `+10` at 30+. */
  streakBonus: { days3: 2, days7: 5, days30: 10 } as const,
  /** First-time save to journal. */
  saveToJournal: 3,
  /** Per question answered right in topic practice or review, once it is due. */
  practiceCorrect: 2,
  /** Per step of the daily puzzle solved: the flag, then the map. */
  puzzleStep: 5,
  /** One-time path completion bonus. */
  completeLearningPath: 100,
} as const;

/** Streak bonus for the current consecutive-day count (0 = no bonus). */
export function streakBonusXp(streakDays: number): number {
  if (streakDays >= 30) return XP_RULES.streakBonus.days30;
  if (streakDays >= 7) return XP_RULES.streakBonus.days7;
  if (streakDays >= 3) return XP_RULES.streakBonus.days3;
  return 0;
}

/** XP for completing one challenge attempt. `correct` is clamped to 0..5. */
export function challengeXp(correctCount: number): number {
  const clamped = Math.max(0, Math.min(5, Math.floor(correctCount)));
  return XP_RULES.challengeByScore[clamped]!;
}

/** Per-attempt weekly-challenge XP, indexed by correct-count 0..10. The country
 *  `challengeByScore` only covers 0..5, so a 10-question weekly needs its own
 *  curve — a floor for showing up, +5 per correct, so every one of the 10
 *  questions matters and a perfect week is worth ~2x a country challenge. Tunable
 *  here as the single source of truth. Length MUST stay WEEKLY count + 1. */
export const WEEKLY_CHALLENGE_BY_SCORE = [
  10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60,
] as const;

/** XP for one weekly-challenge attempt. `correct` is clamped to 0..10. */
export function weeklyChallengeXp(correctCount: number): number {
  const max = WEEKLY_CHALLENGE_BY_SCORE.length - 1;
  const clamped = Math.max(0, Math.min(max, Math.floor(correctCount)));
  return WEEKLY_CHALLENGE_BY_SCORE[clamped]!;
}
