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
