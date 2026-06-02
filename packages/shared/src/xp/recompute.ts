// Deterministic XP recomputation. Used by the anonymous→account merge to set a
// canonical `xpTotal` from stored facts (rather than naively summing two live
// totals, which would double-count or mis-handle threshold-crossing).
//
// CRITICAL: challenge XP is recomputed from `score` via `challengeXp`, NOT read
// from `challenge_results.xpEarned` — that stored column bakes in the
// achievement XP awarded during the same submit, which is ALSO counted via
// `achievementXp`. Summing the column would double-count. Recomputing the base
// from score keeps each XP source counted exactly once.
//
// Not reconstructable (and therefore intentionally excluded): journal re-save
// farming (only the current `savedToJournal` flag survives) and streak bonuses
// (not awarded in V1). See the merge service for how those are handled.

import { XP_RULES, challengeXp } from './rules';

export interface XpRecomputeFacts {
  /** Number of `user_progress` rows (each = one +exploreNewCountry award). */
  countriesExplored: number;
  /** `user_progress` rows with `completed = true` (+completeCountryProfile each). */
  profilesCompleted: number;
  /** `user_progress` rows with `savedToJournal = true` (+saveToJournal each). */
  journalSaves: number;
  /** Every `challenge_results.score` — base XP is `challengeXp(score)` per row. */
  challengeScores: readonly number[];
  /** Number of `path_completions` rows (+completeLearningPath each). */
  pathCompletions: number;
  /** Σ `achievements.xpReward` over the user's `user_achievements` (counted once). */
  achievementXp: number;
}

/** Canonical lifetime XP from stored facts. Deterministic and idempotent. */
export function recomputeXpTotal(f: XpRecomputeFacts): number {
  const explore = f.countriesExplored * XP_RULES.exploreNewCountry;
  const complete = f.profilesCompleted * XP_RULES.completeCountryProfile;
  const journal = f.journalSaves * XP_RULES.saveToJournal;
  const challenge = f.challengeScores.reduce((sum, score) => sum + challengeXp(score), 0);
  const paths = f.pathCompletions * XP_RULES.completeLearningPath;
  return explore + complete + journal + challenge + paths + f.achievementXp;
}
