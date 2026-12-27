// Active challenge session — Zustand store.
//
// Holds: the country code the user is challenging, the served questions,
// the per-index answer (defaults UNANSWERED until the user picks), and the
// session start time so the submit call can report `timeSeconds`.
//
// Lives in memory only — never persisted. Reset on `clear()` (called by
// the result screen on success and by `index.tsx` when a new session
// starts). Tab navigation that revisits the question screen mid-session
// reads from this store.

import { create } from 'zustand';
import { UNANSWERED_ANSWER, type ChallengeLevel, type ChallengeQuestionPublic } from '@wandolo/shared';

/** Sentinel for "not yet answered" — re-exported from shared so the store, the
 *  submit body, and the submit schema all agree. Passed through AS-IS; it
 *  matches no `correctIndex`, so a skipped/timed-out question scores wrong
 *  (never silently coerced to option 0). */
export const UNANSWERED = UNANSWERED_ANSWER;

export interface ChallengeSessionState {
  /** ISO code (or UUID) the user opened the challenge for. */
  countryRef: string | null;
  countryName: string | null;
  level: ChallengeLevel;
  questions: ChallengeQuestionPublic[];
  /** Index per question — `UNANSWERED` until the user picks. Length = questions.length. */
  answers: number[];
  /** ms-since-epoch when the user landed on /question (index 0). */
  startedAt: number | null;

  /** Start a fresh session — replaces any in-flight session. */
  start(input: {
    countryRef: string;
    countryName: string;
    level?: ChallengeLevel;
    questions: ChallengeQuestionPublic[];
  }): void;
  /** Record the user's pick for question `index`. */
  answerQuestion(index: number, answer: number): void;
  /** Mark the session as begun (sets `startedAt` once). Idempotent. */
  markStarted(now?: number): void;
  /** Wipe the session — called after submit completes or on user exit. */
  clear(): void;
}

export const useChallengeStore = create<ChallengeSessionState>((set, get) => ({
  countryRef: null,
  countryName: null,
  level: 'standard',
  questions: [],
  answers: [],
  startedAt: null,

  start: ({ countryRef, countryName, level = 'standard', questions }) =>
    set({
      countryRef,
      countryName,
      level,
      questions,
      answers: questions.map(() => UNANSWERED),
      startedAt: null,
    }),

  answerQuestion: (index, answer) => {
    const { answers } = get();
    if (index < 0 || index >= answers.length) return;
    if (answers[index] === answer) return;
    const next = answers.slice();
    next[index] = answer;
    set({ answers: next });
  },

  markStarted: (now = Date.now()) => {
    if (get().startedAt === null) set({ startedAt: now });
  },

  clear: () =>
    set({
      countryRef: null,
      countryName: null,
      level: 'standard',
      questions: [],
      answers: [],
      startedAt: null,
    }),
}));

/** Computed session duration in seconds, clamped ≥ 0. */
export function sessionElapsedSeconds(startedAt: number | null, now = Date.now()): number {
  if (startedAt === null) return 0;
  return Math.max(0, Math.floor((now - startedAt) / 1000));
}
