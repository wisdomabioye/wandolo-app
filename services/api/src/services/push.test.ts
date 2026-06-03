// Integration tests for the push registry + streak-reminder targeting (Phase T).
// Gated on DATABASE_URL_TEST. Service-level (uses the test db directly).

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeTestDb,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../__tests__/db.js';
import { deviceTokens } from '../db/schema/deviceTokens.js';
import { runStreakReminders } from '../jobs/streakReminders.js';
import {
  registerDeviceToken,
  removeDeviceToken,
  tokensForUsers,
  usersDueForStreakReminder,
} from './push.js';

beforeAll(async () => {
  if (integrationTestsEnabled) await initTestDb();
});
afterAll(async () => {
  if (integrationTestsEnabled) await closeTestDb();
});
beforeEach(async () => {
  if (integrationTestsEnabled) await truncateAll();
});

const NOW = new Date('2026-06-03T12:00:00Z');
const YESTERDAY = new Date('2026-06-02T08:00:00Z');

describe.skipIf(!integrationTestsEnabled)('push registry', () => {
  it('registers a token, then upserts (reassigns the device to a new user)', async () => {
    const a = await createUser();
    const b = await createUser();
    await registerDeviceToken(testDb(), a.id, 'ExponentPushToken[xx]', 'ios');
    await registerDeviceToken(testDb(), a.id, 'ExponentPushToken[xx]', 'ios'); // idempotent
    const [row1] = await testDb().select().from(deviceTokens);
    expect(row1!.userId).toBe(a.id);
    // Same physical token now used by user b → reassigned, not duplicated.
    await registerDeviceToken(testDb(), b.id, 'ExponentPushToken[xx]', 'android');
    const rows = await testDb().select().from(deviceTokens);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.userId).toBe(b.id);
    expect(rows[0]!.platform).toBe('android');
  });

  it('removes only the owner’s token', async () => {
    const a = await createUser();
    const b = await createUser();
    await registerDeviceToken(testDb(), a.id, 'tok-a', 'ios');
    await registerDeviceToken(testDb(), b.id, 'tok-b', 'ios');
    await removeDeviceToken(testDb(), a.id, 'tok-b'); // not a's → no-op
    expect(await testDb().select().from(deviceTokens)).toHaveLength(2);
    await removeDeviceToken(testDb(), a.id, 'tok-a');
    const rows = await testDb().select().from(deviceTokens);
    expect(rows.map((r) => r.token)).toEqual(['tok-b']);
  });

  it('tokensForUsers returns every token for the given users', async () => {
    const a = await createUser();
    await registerDeviceToken(testDb(), a.id, 'tok-1', 'ios');
    await registerDeviceToken(testDb(), a.id, 'tok-2', 'android');
    expect((await tokensForUsers(testDb(), [a.id])).sort()).toEqual(['tok-1', 'tok-2']);
    expect(await tokensForUsers(testDb(), [])).toEqual([]);
  });
});

describe.skipIf(!integrationTestsEnabled)('usersDueForStreakReminder', () => {
  it('selects only users active YESTERDAY with a live streak', async () => {
    const due = await createUser({ streakDays: 5, streakLastDate: YESTERDAY });
    await createUser({ streakDays: 3, streakLastDate: NOW }); // already active today
    await createUser({ streakDays: 0, streakLastDate: YESTERDAY }); // no live streak
    await createUser({ streakDays: 2, streakLastDate: YESTERDAY, deletedAt: NOW }); // deleted

    const ids = await usersDueForStreakReminder(testDb(), NOW);
    expect(ids).toEqual([due.id]);
  });
});

describe.skipIf(!integrationTestsEnabled)('runStreakReminders', () => {
  it('pushes to at-risk users’ devices and reports counts', async () => {
    const due = await createUser({ streakDays: 5, streakLastDate: YESTERDAY });
    await registerDeviceToken(testDb(), due.id, 'tok-due', 'ios');
    const fetch = vi.fn(async () => new Response('{}', { status: 200 })) as unknown as typeof globalThis.fetch;

    const result = await runStreakReminders({ database: testDb(), fetch, now: NOW });
    expect(result).toEqual({ users: 1, sent: 1 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('no-ops when nobody is at risk', async () => {
    const fetch = vi.fn() as unknown as typeof globalThis.fetch;
    expect(await runStreakReminders({ database: testDb(), fetch, now: NOW })).toEqual({
      users: 0,
      sent: 0,
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});
