// Ambient sign-in prompt trigger wiring. Single module so every callsite
// (explore mutation onSuccess, challenge result screen, auth-store
// subscriber) routes through the same predicates — adding/changing a
// threshold edits one file, not several.
//
// `requestPrompt` in `stores/signInPrompt.ts` already no-ops for non-anon
// users and respects cooldown via `prompt-controller`, so these helpers
// can be called unconditionally on every event.

import { useEffect } from 'react';
import { useAuthStore } from '../stores/auth';
import { useSignInPromptStore } from '../stores/signInPrompt';
import type { SignInPromptTrigger } from './prompt-controller';

/** Outcome fields any "I did a thing" mutation may surface. Optional so
 *  callers with partial data (e.g. ChallengeSubmitResponse has no
 *  streak signal) pass what they have. */
export interface PromptOutcomeSignals {
  leveledUp?: boolean;
  newLevel?: number;
  streakUpdated?: boolean;
  currentStreak?: number;
}

/** Thresholds live as named constants so a future tweak ("show at level 5
 *  instead of 3") is a single-line edit, not a copy-search-replace. */
export const LEVEL_PROMPT_THRESHOLD = 3;
export const STREAK_PROMPT_THRESHOLD = 7;
export const EXPLORATION_PROMPT_THRESHOLD = 3;

/** Pure: which triggers fit this outcome? Returns the trigger names that
 *  satisfy each rule. Order = call order in {@link fireOutcomeTriggers}. */
export function evaluateOutcomeTriggers(
  outcome: PromptOutcomeSignals,
): SignInPromptTrigger[] {
  const triggers: SignInPromptTrigger[] = [];
  if (outcome.streakUpdated && (outcome.currentStreak ?? 0) >= STREAK_PROMPT_THRESHOLD) {
    triggers.push('streak-7-days');
  }
  if (outcome.leveledUp && (outcome.newLevel ?? 0) >= LEVEL_PROMPT_THRESHOLD) {
    // Pushed AFTER streak so that — if both fire on the same submit — the
    // store's last-wins behavior surfaces level-up (the more notable
    // milestone). The streak trigger silently waits for its next event.
    triggers.push('level-3');
  }
  return triggers;
}

/** Fire applicable ambient triggers for a server response. Safe to call
 *  unconditionally — `requestPrompt` enforces isAnonymous + cooldown. */
export function fireOutcomeTriggers(outcome: PromptOutcomeSignals): void {
  const { requestPrompt } = useSignInPromptStore.getState();
  for (const trigger of evaluateOutcomeTriggers(outcome)) {
    requestPrompt(trigger);
  }
}

/** Pure: should the "after N explorations" trigger fire now? */
export function shouldFireExplorationCountTrigger(args: {
  isAnonymous: boolean;
  countriesExplored: number;
}): boolean {
  return args.isAnonymous && args.countriesExplored >= EXPLORATION_PROMPT_THRESHOLD;
}

/** React hook: subscribe to `countriesExploredCount` from the auth store
 *  and request the `after-3-explorations` prompt whenever the threshold is
 *  satisfied. Mounted globally in `_layout.tsx`; cooldown deduplicates so
 *  re-firing on every refetch is harmless. */
export function useFireExplorationCountTrigger(): void {
  const isAnonymous = useAuthStore((s) => s.isAnonymous);
  const countriesExplored = useAuthStore((s) => s.user?.countriesExploredCount ?? 0);
  useEffect(() => {
    if (shouldFireExplorationCountTrigger({ isAnonymous, countriesExplored })) {
      useSignInPromptStore.getState().requestPrompt('after-3-explorations');
    }
  }, [isAnonymous, countriesExplored]);
}
