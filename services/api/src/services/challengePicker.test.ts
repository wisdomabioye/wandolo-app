import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHALLENGE_QUESTION_COUNT } from '@wandolo/shared';
import {
  DIFFICULTY_SPLIT,
  pickChallengeQuestions,
  type PickableQuestion,
} from './challengePicker.js';

function q(id: string, difficulty: 1 | 2 | 3): PickableQuestion {
  return { id, difficulty };
}

beforeEach(() => {
  // Determinism for shuffle-based assertions.
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('pickChallengeQuestions', () => {
  it('returns null when the pool is smaller than CHALLENGE_QUESTION_COUNT', () => {
    const tiny = [q('a', 1), q('b', 2)];
    expect(pickChallengeQuestions(tiny, new Set())).toBeNull();
  });

  it('returns exactly CHALLENGE_QUESTION_COUNT when pool size === count', () => {
    const pool = [q('a', 1), q('b', 1), q('c', 2), q('d', 2), q('e', 3)];
    const out = pickChallengeQuestions(pool, new Set());
    expect(out).not.toBeNull();
    expect(out!).toHaveLength(CHALLENGE_QUESTION_COUNT);
  });

  it('honors the 2/2/1 difficulty split when pool is rich', () => {
    const pool = [
      q('e1', 1), q('e2', 1), q('e3', 1),
      q('m1', 2), q('m2', 2), q('m3', 2),
      q('h1', 3), q('h2', 3),
    ];
    const out = pickChallengeQuestions(pool, new Set())!;
    const counts = { 1: 0, 2: 0, 3: 0 };
    for (const item of out) counts[item.difficulty as 1 | 2 | 3] += 1;
    expect(counts).toEqual(DIFFICULTY_SPLIT);
  });

  it('prefers unseen questions over recently-seen ones', () => {
    const seen = ['e1', 'm1', 'h1'];
    const pool = [
      q('e1', 1), q('e2', 1), q('e3', 1),
      q('m1', 2), q('m2', 2), q('m3', 2),
      q('h1', 3), q('h2', 3),
    ];
    const out = pickChallengeQuestions(pool, new Set(seen))!;
    const picked = new Set(out.map((p) => p.id));
    // None of the seen IDs should be picked while unseen are sufficient.
    expect(picked.has('e1')).toBe(false);
    expect(picked.has('m1')).toBe(false);
    expect(picked.has('h1')).toBe(false);
  });

  it('falls back to seen questions when an entire bucket is exhausted of unseen', () => {
    // Only 1 hard question, and it has been seen.
    const pool = [
      q('e1', 1), q('e2', 1),
      q('m1', 2), q('m2', 2),
      q('h1', 3),
    ];
    const out = pickChallengeQuestions(pool, new Set(['h1']))!;
    // h1 must be selected (only hard available) even though it's seen.
    expect(out.some((p) => p.id === 'h1')).toBe(true);
    expect(out).toHaveLength(CHALLENGE_QUESTION_COUNT);
  });

  it('rebalances across buckets when a difficulty has zero supply', () => {
    // No hard questions at all → rebalance grabs another easy/medium.
    const pool = [
      q('e1', 1), q('e2', 1), q('e3', 1),
      q('m1', 2), q('m2', 2), q('m3', 2),
    ];
    const out = pickChallengeQuestions(pool, new Set())!;
    expect(out).toHaveLength(CHALLENGE_QUESTION_COUNT);
    expect(out.some((p) => p.difficulty === 3)).toBe(false);
  });

  it('never returns duplicate question ids', () => {
    const pool = [
      q('e1', 1), q('e2', 1), q('e3', 1),
      q('m1', 2), q('m2', 2), q('m3', 2),
      q('h1', 3), q('h2', 3),
    ];
    const out = pickChallengeQuestions(pool, new Set())!;
    const ids = new Set(out.map((p) => p.id));
    expect(ids.size).toBe(out.length);
  });
});
