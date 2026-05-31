// Q-07 hard-delete purge. Uses the integration DB so we exercise the real
// FK behaviour: CASCADE wipes the user's children, SET NULL preserves the audit
// log. Mirrors progressStats.test.ts (service uses the global db(), so we point
// DATABASE_URL at the test DB).

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq, isNull } from 'drizzle-orm';
import {
  closeTestDb,
  createCountry,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../__tests__/db.js';
import { users } from '../db/schema/users.js';
import { userProgress } from '../db/schema/userProgress.js';
import { usersDeletionLog } from '../db/schema/usersDeletionLog.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (n: number, from: Date = new Date()): Date =>
  new Date(from.getTime() - n * DAY_MS);

beforeAll(async () => {
  if (!integrationTestsEnabled) return;
  vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
  await initTestDb();
});

afterAll(async () => {
  if (!integrationTestsEnabled) return;
  await closeTestDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  if (!integrationTestsEnabled) return;
  await truncateAll();
});

async function userExists(id: string): Promise<boolean> {
  const rows = await testDb().select({ id: users.id }).from(users).where(eq(users.id, id));
  return rows.length > 0;
}

describe.skipIf(!integrationTestsEnabled)('purgeDeletedUsers', () => {
  it('purges a user soft-deleted past the retention window', async () => {
    const { purgeDeletedUsers } = await import('./userPurge.js');
    const user = await createUser({ deletedAt: daysAgo(40) });

    const count = await purgeDeletedUsers();

    expect(count).toBe(1);
    expect(await userExists(user.id)).toBe(false);
  });

  it('does NOT purge a user still within the retention window', async () => {
    const { purgeDeletedUsers } = await import('./userPurge.js');
    const user = await createUser({ deletedAt: daysAgo(10) });

    expect(await purgeDeletedUsers()).toBe(0);
    expect(await userExists(user.id)).toBe(true);
  });

  it('does NOT purge a live (not soft-deleted) user', async () => {
    const { purgeDeletedUsers } = await import('./userPurge.js');
    const user = await createUser({ deletedAt: null });

    expect(await purgeDeletedUsers()).toBe(0);
    expect(await userExists(user.id)).toBe(true);
  });

  it('CASCADE-deletes the purged user’s child rows (no FK error)', async () => {
    const { purgeDeletedUsers } = await import('./userPurge.js');
    const user = await createUser({ deletedAt: daysAgo(40) });
    const country = await createCountry();
    await testDb().insert(userProgress).values({ userId: user.id, countryId: country.id });

    const count = await purgeDeletedUsers();

    expect(count).toBe(1);
    const progress = await testDb()
      .select({ id: userProgress.id })
      .from(userProgress)
      .where(eq(userProgress.userId, user.id));
    expect(progress).toHaveLength(0);
  });

  it('preserves the audit log row (FK SET NULL) after purge', async () => {
    const { purgeDeletedUsers } = await import('./userPurge.js');
    const user = await createUser({ deletedAt: daysAgo(40) });
    await testDb().insert(usersDeletionLog).values({
      userId: user.id,
      triggeredBy: 'self',
      deletedAt: daysAgo(40),
    });

    await purgeDeletedUsers();

    // Audit row survives with the back-pointer nulled out.
    const logs = await testDb().select().from(usersDeletionLog);
    expect(logs).toHaveLength(1);
    expect(logs[0]!.userId).toBeNull();
    const orphaned = await testDb()
      .select()
      .from(usersDeletionLog)
      .where(isNull(usersDeletionLog.userId));
    expect(orphaned).toHaveLength(1);
  });

  it('uses strict "<" at the cutoff boundary (injected clock + window)', async () => {
    const { purgeDeletedUsers } = await import('./userPurge.js');
    const now = new Date('2026-05-31T00:00:00.000Z');
    const cutoff = new Date(now.getTime() - 30 * DAY_MS); // 2026-05-01T00:00:00Z

    const atCutoff = await createUser({ deletedAt: cutoff }); // not strictly older → kept
    const justOlder = await createUser({ deletedAt: new Date(cutoff.getTime() - 1) }); // purged

    const count = await purgeDeletedUsers({ now, retentionDays: 30 });

    expect(count).toBe(1);
    expect(await userExists(atCutoff.id)).toBe(true);
    expect(await userExists(justOlder.id)).toBe(false);
  });

  it('returns the count when multiple users are eligible', async () => {
    const { purgeDeletedUsers } = await import('./userPurge.js');
    await createUser({ deletedAt: daysAgo(31) });
    await createUser({ deletedAt: daysAgo(60) });
    await createUser({ deletedAt: daysAgo(5) }); // within window — kept
    await createUser({ deletedAt: null }); // live — kept

    expect(await purgeDeletedUsers()).toBe(2);
  });
});
