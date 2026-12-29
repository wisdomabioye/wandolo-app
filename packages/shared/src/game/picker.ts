// Question selection, daily country and weekly set.

import { CHALLENGE_QUESTION_COUNT } from '../schemas/api/challenge';

export type ChallengeLevel = 'standard' | 'hard' | 'expert';

/** How many questions of each difficulty (1–5) a level asks for. A level only
 *  draws from the difficulties it lists. */
export const LEVEL_SPLITS: Readonly<Record<ChallengeLevel, Readonly<Record<number, number>>>> = {
  standard: { 1: 2, 2: 2, 3: 1 },
  hard: { 3: 2, 4: 3 },
  expert: { 4: 2, 5: 3 },
};

export const inLevel = (difficulty: number, level: ChallengeLevel): boolean =>
  difficulty in LEVEL_SPLITS[level];

export interface PickableQuestion {
  slug: string;
  difficulty: number;
}

export function shuffled<T>(input: readonly T[], random: () => number = Math.random): T[] {
  const out = input.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Prefer unseen questions within each difficulty, fall back to seen ones, then
 *  top up from any difficulty. `null` when the pool is too small. */
export function pickChallengeQuestions<T extends PickableQuestion>(
  pool: readonly T[],
  recentlySeen: ReadonlySet<string>,
  random: () => number = Math.random,
  level: ChallengeLevel = 'standard',
): T[] | null {
  const split = LEVEL_SPLITS[level];
  const eligible = pool.filter((q) => inLevel(q.difficulty, level));
  if (eligible.length < CHALLENGE_QUESTION_COUNT) return null;

  const selected: T[] = [];
  for (const difficulty of Object.keys(split).map(Number)) {
    const bucket = shuffled(eligible.filter((q) => q.difficulty === difficulty), random);
    const ordered = [
      ...bucket.filter((q) => !recentlySeen.has(q.slug)),
      ...bucket.filter((q) => recentlySeen.has(q.slug)),
    ];
    selected.push(...ordered.slice(0, split[difficulty]));
  }

  if (selected.length < CHALLENGE_QUESTION_COUNT) {
    const taken = new Set(selected.map((q) => q.slug));
    const rest = shuffled(eligible.filter((q) => !taken.has(q.slug)), random);
    selected.push(...rest.slice(0, CHALLENGE_QUESTION_COUNT - selected.length));
  }
  return shuffled(selected, random);
}

/** FNV-1a 32-bit — a stable, runtime-independent seed. */
export function hashString(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32 — small seeded PRNG. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function utcDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** A country for the day: walk a shuffled copy of the catalog, one per UTC day, and
 *  reshuffle after each full pass — so it never runs out, however small the
 *  catalog. Everyone on the same catalog sees the same pick. Each `salt` has its
 *  own order. */
export function pickDaily<T extends { code: string }>(
  countries: readonly T[],
  now: Date,
  salt = 'daily',
): T | null {
  const n = countries.length;
  if (n === 0) return null;
  const day = Math.floor(now.getTime() / 86_400_000);
  const sorted = [...countries].sort((a, b) => a.code.localeCompare(b.code));
  const order = shuffled(sorted, seededRandom(hashString(`${salt}:${Math.floor(day / n)}`)));
  return order[day % n]!;
}

/** ISO-8601 week id, e.g. `2026-W52`. */
export function isoWeekId(now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const year = d.getUTCFullYear();
  const week = Math.ceil(((d.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

export function pickWeekly<T extends { slug: string }>(
  questions: readonly T[],
  weekId: string,
  count: number,
): T[] {
  return questions
    .map((q) => ({ q, key: hashString(`${weekId}:${q.slug}`) }))
    .sort((a, b) => a.key - b.key || a.q.slug.localeCompare(b.q.slug))
    .slice(0, count)
    .map(({ q }) => q);
}
