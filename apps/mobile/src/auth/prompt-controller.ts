// Progressive sign-in prompt controller. Per D-10 spec +
// `08-ONBOARDING §5 Progressive Sign-In Prompts`.
//
// Tracks per-trigger dismissals in MMKV. `shouldShowPrompt(trigger)` returns
// true only if:
//   1. User is currently anonymous (otherwise nothing to upgrade).
//   2. Last dismissal of this trigger is outside the cooldown window.
//   3. The user hasn't dismissed this trigger 3+ times (then cooldown extends
//      to 7 days per spec).
//
// All decisions are observable for unit tests via `evaluatePrompt({ now,
// state, isAnonymous })` — pure logic with `now`/`state` injected.

import { mmkv } from '../storage/mmkv';
import { MMKV_KEYS } from '../storage/keys';

export const SIGN_IN_PROMPT_TRIGGERS = [
  'after-3-explorations',
  'leaderboard-view',
  'league-join',
  'premium-attempt',
  'level-3',
  'streak-7-days',
  // User-initiated CTA (the Profile "Save your progress" card). Generic copy —
  // it must NOT claim a specific count/level/streak, since the user can tap it
  // at any time (e.g. with zero explorations).
  'save-progress',
] as const;
export type SignInPromptTrigger = (typeof SIGN_IN_PROMPT_TRIGGERS)[number];

/** Per-trigger dismissal record. */
export interface DismissalRecord {
  dismissedAt: number;
  dismissCount: number;
}

export type DismissalState = Partial<Record<SignInPromptTrigger, DismissalRecord>>;

/** Cooldown windows (ms). Spec: 24h normally, 7d after 3+ dismissals. */
const COOLDOWN_NORMAL_MS = 24 * 60 * 60 * 1000;
const COOLDOWN_EXTENDED_MS = 7 * 24 * 60 * 60 * 1000;
const EXTENDED_THRESHOLD = 3;

// ─── Pure logic (testable) ──────────────────────────────────────────────────

export function evaluatePrompt(args: {
  now: number;
  state: DismissalState;
  trigger: SignInPromptTrigger;
  isAnonymous: boolean;
}): boolean {
  if (!args.isAnonymous) return false;
  const record = args.state[args.trigger];
  if (!record) return true;
  const cooldownMs =
    record.dismissCount >= EXTENDED_THRESHOLD ? COOLDOWN_EXTENDED_MS : COOLDOWN_NORMAL_MS;
  return args.now - record.dismissedAt >= cooldownMs;
}

export function recordDismissal(args: {
  now: number;
  state: DismissalState;
  trigger: SignInPromptTrigger;
}): DismissalState {
  const prior = args.state[args.trigger];
  return {
    ...args.state,
    [args.trigger]: {
      dismissedAt: args.now,
      dismissCount: (prior?.dismissCount ?? 0) + 1,
    },
  };
}

// ─── MMKV-backed state I/O ──────────────────────────────────────────────────

function loadState(): DismissalState {
  const raw = mmkv().getString(MMKV_KEYS.signInPromptDismissals);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    return parsed as DismissalState;
  } catch {
    return {};
  }
}

function saveState(state: DismissalState): void {
  mmkv().set(MMKV_KEYS.signInPromptDismissals, JSON.stringify(state));
}

// ─── Public API ─────────────────────────────────────────────────────────────

export function shouldShowPrompt(trigger: SignInPromptTrigger, isAnonymous: boolean): boolean {
  return evaluatePrompt({
    now: Date.now(),
    state: loadState(),
    trigger,
    isAnonymous,
  });
}

export function dismissPrompt(trigger: SignInPromptTrigger): void {
  const next = recordDismissal({ now: Date.now(), state: loadState(), trigger });
  saveState(next);
}

/** Test-only — clear all dismissal records. */
export function _resetDismissals(): void {
  saveState({});
}
