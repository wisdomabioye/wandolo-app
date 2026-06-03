// Shared bootstrap for schema-level integration tests.
//
// Each test file is expected to:
//   - call `beforeAll(initTestDb)` to connect + migrate (idempotent)
//   - call `afterAll(closeTestDb)` to release the pool
//   - call `truncateAll()` in its own beforeEach (FK-safe order)
//
// Excluded from prod build via tsconfig.build.json `src/**/__tests__/**`
// and from test collection by vitest's `*.test.ts` glob (this file is `.ts`).

import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { expect } from 'vitest';
import { CHALLENGE_QUESTION_COUNT, type FriendshipStatus } from '@wandolo/shared';
import * as schema from '../db/schema/index.js';

const TEST_DB_URL = process.env.DATABASE_URL_TEST;

export const integrationTestsEnabled = Boolean(TEST_DB_URL);

let client: ReturnType<typeof postgres> | null = null;
let dbInstance: ReturnType<typeof drizzle<typeof schema>> | null = null;

export async function initTestDb(): Promise<void> {
  if (!integrationTestsEnabled) return;
  client = postgres(TEST_DB_URL!, { max: 4, onnotice: () => {} });
  dbInstance = drizzle(client, { schema });
  await migrate(dbInstance, { migrationsFolder: './src/db/migrations' });
}

export async function closeTestDb(): Promise<void> {
  if (!client) return;
  await client.end({ timeout: 5 });
  client = null;
  dbInstance = null;
}

export function db(): ReturnType<typeof drizzle<typeof schema>> {
  if (!dbInstance) {
    throw new Error('initTestDb() must run in beforeAll before db() is used');
  }
  return dbInstance;
}

/**
 * Truncate every domain table in one statement. Postgres requires that every
 * table on the FK-referenced side appear in the list, so listing all four is
 * sufficient — CASCADE is deliberately omitted. If a future migration adds a
 * new FK-bearing table and we forget to add it here, the truncate fails loudly
 * with a constraint error, which is exactly the surface we want: silent
 * truncation via CASCADE would hide the missed update.
 *
 * RESTART IDENTITY is also omitted — UUID PKs have no sequence to reset.
 */
export async function truncateAll(): Promise<void> {
  await db().execute(
    sql`TRUNCATE TABLE user_progress_visits, user_progress, user_achievements, challenge_results, challenge_questions, daily_discoveries, path_completions, users_deletion_log, league_memberships, league_resolutions, friendships, weekly_challenge_results, device_tokens, learning_paths, users, achievements, countries`,
  );
  userCounter = 0;
  countryCounter = 0;
  achievementCounter = 0;
  challengeQuestionCounter = 0;
  learningPathCounter = 0;
}

/**
 * Drizzle wraps PG errors so `.message` reads "Failed query: ..." and the
 * real constraint name lives on `.cause`. Helper drills in and asserts.
 */
export async function expectConstraintViolation(
  promise: Promise<unknown>,
  constraint: string,
): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (e) {
    caught = e;
  }
  expect(
    caught,
    `expected violation of ${constraint}, but query succeeded`,
  ).toBeDefined();
  const cause = (caught as { cause?: { constraint_name?: string; code?: string } })
    .cause;
  expect(cause?.constraint_name).toBe(constraint);
}

// ───── Fixture factories (sync test data) ─────

// Counters are per-fixture-type so creating many users in a test doesn't
// eat into the bounded country-code space. All reset on truncateAll().
let userCounter = 0;
let countryCounter = 0;
let achievementCounter = 0;
let challengeQuestionCounter = 0;
let learningPathCounter = 0;

/** Insert a unique user, return it. */
export async function createUser(overrides: Partial<schema.NewUser> = {}): Promise<schema.User> {
  userCounter += 1;
  const [row] = await db()
    .insert(schema.users)
    .values({
      authProviderUid: `test-uid-${Date.now()}-${userCounter}`,
      authProvider: 'anonymous',
      ...overrides,
    })
    .returning();
  return row!;
}

/** Insert a friendship between two users, applying the canonical `user_a < user_b`
 *  ordering. Defaults to an accepted friendship requested by the first user. */
export async function createFriendship(
  u1: string,
  u2: string,
  opts: { status?: FriendshipStatus; requestedBy?: string } = {},
): Promise<schema.Friendship> {
  const [userA, userB] = u1 < u2 ? [u1, u2] : [u2, u1];
  const status = opts.status ?? 'accepted';
  const [row] = await db()
    .insert(schema.friendships)
    .values({
      userA,
      userB,
      requestedBy: opts.requestedBy ?? userA,
      status,
      respondedAt: status === 'pending' ? null : new Date(),
    })
    .returning();
  return row!;
}

/** Insert a unique country, return it. Codes are X-prefixed (ISO user-assigned). */
export async function createCountry(
  overrides: Partial<schema.NewCountry> = {},
): Promise<schema.Country> {
  countryCounter += 1;
  // ISO 3166-1 reserves XA-XZ for user-assigned codes — we burn through that
  // range one per call. Each truncateAll() resets the counter, so a single
  // test would have to insert > 26 unique countries to exhaust it. If you
  // ever hit this, pass an explicit { code, code3 } override rather than
  // lengthening the helper's encoding — a 27-country test is a smell.
  if (countryCounter > 26) {
    throw new Error(
      'createCountry exhausted XA..XZ; pass an explicit { code, code3 } override',
    );
  }
  const letter = String.fromCharCode(65 + (countryCounter - 1));
  const [row] = await db()
    .insert(schema.countries)
    .values({
      code: `X${letter}`,
      code3: `X${letter}X`,
      name: `Testland-${countryCounter}`,
      continent: 'Africa',
      ...overrides,
    })
    .returning();
  return row!;
}

/** Insert a unique achievement, return it. */
export async function createAchievement(
  overrides: Partial<schema.NewAchievement> = {},
): Promise<schema.Achievement> {
  achievementCounter += 1;
  const [row] = await db()
    .insert(schema.achievements)
    .values({
      slug: `test-ach-${achievementCounter}`,
      title: `Test Achievement ${achievementCounter}`,
      description: 'A test fixture',
      category: 'exploration',
      criteria: { type: 'countries_explored', threshold: 1 },
      ...overrides,
    })
    .returning();
  return row!;
}

/**
 * Insert a unique challenge question for a given country.
 * Defaults to a 4-option multiple_choice with correctIndex=0.
 */
export async function createChallengeQuestion(
  countryId: string,
  overrides: Partial<schema.NewChallengeQuestion> = {},
): Promise<schema.ChallengeQuestion> {
  challengeQuestionCounter += 1;
  const [row] = await db()
    .insert(schema.challengeQuestions)
    .values({
      countryId,
      slug: `q-${challengeQuestionCounter}`,
      type: 'multiple_choice',
      difficulty: 1,
      question: `Test question ${challengeQuestionCounter}?`,
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
      ...overrides,
    })
    .returning();
  return row!;
}

/**
 * Insert a challenge result — the source of truth for scores/stars. Defaults to
 * a full-length attempt; pass `score` for the outcome under test.
 */
export async function createChallengeResult(
  userId: string,
  countryId: string,
  score: number,
  overrides: Partial<schema.NewChallengeResult> = {},
): Promise<schema.ChallengeResult> {
  // CHECK: jsonb_array_length(question_ids_seen) = total_questions. Derive the
  // seen-ids from the effective total so the constraint always holds.
  const totalQuestions = overrides.totalQuestions ?? CHALLENGE_QUESTION_COUNT;
  const questionIdsSeen =
    overrides.questionIdsSeen ?? Array.from({ length: totalQuestions }, (_, i) => `seen-${i}`);
  const [row] = await db()
    .insert(schema.challengeResults)
    .values({
      userId,
      countryId,
      score,
      timeSeconds: 30,
      xpEarned: 0,
      ...overrides,
      totalQuestions,
      questionIdsSeen,
    })
    .returning();
  return row!;
}

/** Insert a unique learning path with at least one country in its sequence. */
export async function createLearningPath(
  countryIds: string[],
  overrides: Partial<schema.NewLearningPath> = {},
): Promise<schema.LearningPath> {
  if (countryIds.length === 0) {
    throw new Error('createLearningPath requires at least one countryId');
  }
  learningPathCounter += 1;
  const [row] = await db()
    .insert(schema.learningPaths)
    .values({
      slug: `test-path-${learningPathCounter}`,
      title: `Test Path ${learningPathCounter}`,
      description: 'A test fixture',
      countryIds,
      ...overrides,
    })
    .returning();
  return row!;
}
