// H-01 — Select 5 challenge questions for a country with no-repeat memory
// and a 2/2/1 (easy/medium/hard) difficulty split.
//
// Pure logic over a candidate pool: the caller hands in
//   - `active` — all isActive=true questions for the country
//   - `recentlySeenIds` — flat set of question IDs aggregated from the
//     user's last N challenge attempts on this country.
// Returns either { selected } (5 questions, deterministic-via-shuffle) or
// null when even the unfiltered pool can't satisfy the count.

import { CHALLENGE_QUESTION_COUNT } from '@wandolo/shared';

/** 2/2/1 split per `05-FEATURES-V1 §F5`. Sum must equal CHALLENGE_QUESTION_COUNT. */
export const DIFFICULTY_SPLIT: Readonly<Record<1 | 2 | 3, number>> = {
  1: 2, // easy
  2: 2, // medium
  3: 1, // hard
};

export interface PickableQuestion {
  id: string;
  difficulty: number;
}

/** Fisher–Yates shuffle (in place clone-and-shuffle). */
function shuffled<T>(input: readonly T[]): T[] {
  const out = input.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function bucketize<T extends PickableQuestion>(qs: readonly T[]): Map<1 | 2 | 3, T[]> {
  const m = new Map<1 | 2 | 3, T[]>([
    [1, []],
    [2, []],
    [3, []],
  ]);
  for (const q of qs) {
    if (q.difficulty === 1 || q.difficulty === 2 || q.difficulty === 3) {
      m.get(q.difficulty)!.push(q);
    }
  }
  return m;
}

/**
 * Selects up to CHALLENGE_QUESTION_COUNT questions honoring the difficulty split.
 *
 * Strategy:
 *   1. Prefer unseen questions (those NOT in `recentlySeenIds`).
 *   2. For each difficulty bucket, take min(unseen-count, desired-count).
 *   3. If any bucket is short, fall back to seen-questions within that bucket.
 *   4. If a bucket is STILL short after fallback, the rest comes from any
 *      bucket (rebalance fallback) so we always return a full set when the
 *      total pool ≥ CHALLENGE_QUESTION_COUNT.
 *   5. Returns null when the unfiltered pool itself is < CHALLENGE_QUESTION_COUNT.
 */
export function pickChallengeQuestions<T extends PickableQuestion>(
  active: readonly T[],
  recentlySeenIds: ReadonlySet<string>,
): T[] | null {
  if (active.length < CHALLENGE_QUESTION_COUNT) return null;

  const unseen = active.filter((q) => !recentlySeenIds.has(q.id));
  const seen = active.filter((q) => recentlySeenIds.has(q.id));

  const unseenByDiff = bucketize(unseen);
  const seenByDiff = bucketize(seen);

  const selected: T[] = [];

  // Per-bucket targeted pick (unseen first, then seen fallback).
  for (const [difficulty, desired] of Object.entries(DIFFICULTY_SPLIT) as Array<[
    string,
    number,
  ]>) {
    const d = Number(difficulty) as 1 | 2 | 3;
    const pool = shuffled(unseenByDiff.get(d) ?? []);
    const take = pool.slice(0, desired);
    selected.push(...take);
    if (take.length < desired) {
      const fallback = shuffled(seenByDiff.get(d) ?? []);
      selected.push(...fallback.slice(0, desired - take.length));
    }
  }

  // Rebalance fallback: if any bucket was emptier than the split asks for,
  // top up from whatever's left across all difficulties.
  if (selected.length < CHALLENGE_QUESTION_COUNT) {
    const taken = new Set(selected.map((q) => q.id));
    const rest = shuffled(active.filter((q) => !taken.has(q.id)));
    for (const q of rest) {
      if (selected.length >= CHALLENGE_QUESTION_COUNT) break;
      selected.push(q);
    }
  }

  // Final shuffle so the 2 easy + 2 medium + 1 hard order doesn't telegraph.
  return shuffled(selected).slice(0, CHALLENGE_QUESTION_COUNT);
}
