// Tests for the star-stats service. `starStatsFromScores` is pure (unit-tested
// directly); `bestScoresByCountry` / `starStatsForUser` hit the DB (integration,
// gated on DATABASE_URL_TEST).

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeTestDb,
  createChallengeResult,
  createCountry,
  createUser,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../__tests__/db.js';
import { starStatsFromScores } from './challengeStars.js';

describe('starStatsFromScores (pure)', () => {
  it('returns zero for an empty map', () => {
    expect(starStatsFromScores(new Map())).toEqual({ totalStars: 0, countriesMastered: 0 });
  });

  it('sums stars and counts only 3-star (mastered) countries', () => {
    // 5→3★, 4→2★, 2→1★, 0→0★  ⇒ totalStars 6, mastered 1
    const bests = new Map([
      ['a', 5],
      ['b', 4],
      ['c', 2],
      ['d', 0],
    ]);
    expect(starStatsFromScores(bests)).toEqual({ totalStars: 6, countriesMastered: 1 });
  });

  it('counts every perfect country as mastered', () => {
    const bests = new Map([
      ['a', 5],
      ['b', 5],
    ]);
    expect(starStatsFromScores(bests)).toEqual({ totalStars: 6, countriesMastered: 2 });
  });
});

describe.skipIf(!integrationTestsEnabled)('bestScoresByCountry + starStatsForUser', () => {
  let bestScoresByCountry!: (typeof import('./challengeStars.js'))['bestScoresByCountry'];
  let starStatsForUser!: (typeof import('./challengeStars.js'))['starStatsForUser'];

  beforeAll(async () => {
    vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
    vi.stubEnv('REDIS_URL', '');
    vi.resetModules();
    ({ bestScoresByCountry, starStatsForUser } = await import('./challengeStars.js'));
    await initTestDb();
  });
  afterAll(async () => {
    await closeTestDb();
    vi.unstubAllEnvs();
  });
  beforeEach(async () => {
    await truncateAll();
  });

  it('takes the best (max) score per country and ignores other users', async () => {
    const user = await createUser();
    const other = await createUser();
    const c1 = await createCountry({ name: 'A', continent: 'Africa' });
    const c2 = await createCountry({ name: 'B', continent: 'Asia' });
    await createChallengeResult(user.id, c1.id, 2);
    await createChallengeResult(user.id, c1.id, 5); // best for c1
    await createChallengeResult(user.id, c2.id, 4);
    await createChallengeResult(other.id, c1.id, 5); // another user — excluded

    const bests = await bestScoresByCountry(user.id);
    expect(bests.get(c1.id)).toBe(5);
    expect(bests.get(c2.id)).toBe(4);
    expect(bests.size).toBe(2);

    // 5→3★ + 4→2★ = 5 stars, 1 mastered.
    expect(await starStatsForUser(user.id)).toEqual({ totalStars: 5, countriesMastered: 1 });
  });

  it('folds an in-flight attempt that beats the stored best', async () => {
    const user = await createUser();
    const c1 = await createCountry({ name: 'A', continent: 'Africa' });
    await createChallengeResult(user.id, c1.id, 2); // stored best 2 → 1★

    // Without fold: 1 star, 0 mastered.
    expect(await starStatsForUser(user.id)).toEqual({ totalStars: 1, countriesMastered: 0 });
    // Folding a perfect attempt for c1 → 3★, mastered.
    expect(await starStatsForUser(user.id, { countryId: c1.id, score: 5 })).toEqual({
      totalStars: 3,
      countriesMastered: 1,
    });
  });

  it('a lower in-flight attempt does not lower the stored best', async () => {
    const user = await createUser();
    const c1 = await createCountry({ name: 'A', continent: 'Africa' });
    await createChallengeResult(user.id, c1.id, 5); // already mastered
    expect(await starStatsForUser(user.id, { countryId: c1.id, score: 1 })).toEqual({
      totalStars: 3,
      countriesMastered: 1,
    });
  });
});
