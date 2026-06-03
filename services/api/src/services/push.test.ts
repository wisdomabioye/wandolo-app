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
  pruneDeviceTokens,
  registerDeviceToken,
  removeDeviceToken,
  tokensForUsers,
  usersDueForStreakReminder,
} from './push.js';

/** A fetch stub returning one ticket per posted message; `invalid` tokens come
 *  back as DeviceNotRegistered, the rest ok. */
function ticketFetch(invalid: Set<string> = new Set<string>()) {
  return vi.fn(async (_url: string, init: { body: string }) => {
    const chunk = JSON.parse(init.body) as { to: string }[];
    const data = chunk.map((m) =>
      invalid.has(m.to)
        ? { status: 'error', details: { error: 'DeviceNotRegistered' } }
        : { status: 'ok' },
    );
    return new Response(JSON.stringify({ data }), { status: 200 });
  }) as unknown as typeof globalThis.fetch;
}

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

  it('pruneDeviceTokens deletes the given tokens regardless of owner', async () => {
    const a = await createUser();
    await registerDeviceToken(testDb(), a.id, 'keep', 'ios');
    await registerDeviceToken(testDb(), a.id, 'drop', 'android');
    await pruneDeviceTokens(testDb(), ['drop', 'never-existed']);
    expect((await testDb().select().from(deviceTokens)).map((r) => r.token)).toEqual(['keep']);
    await pruneDeviceTokens(testDb(), []); // empty → no-op
    expect(await testDb().select().from(deviceTokens)).toHaveLength(1);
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

  it('computes "yesterday" in UTC even for a late-UTC-day run (tz-independent)', async () => {
    // The job runs near UTC midnight; both sides of the comparison must be UTC so
    // the result never depends on the db session timezone.
    const lateNow = new Date('2026-06-03T23:30:00Z');
    const due = await createUser({ streakDays: 4, streakLastDate: new Date('2026-06-02T02:00:00Z') });
    await createUser({ streakDays: 4, streakLastDate: new Date('2026-06-03T02:00:00Z') }); // today UTC
    const ids = await usersDueForStreakReminder(testDb(), lateNow);
    expect(ids).toEqual([due.id]);
  });
});

describe.skipIf(!integrationTestsEnabled)('runStreakReminders', () => {
  it('pushes to at-risk users’ devices and reports counts', async () => {
    const due = await createUser({ streakDays: 5, streakLastDate: YESTERDAY });
    await registerDeviceToken(testDb(), due.id, 'tok-due', 'ios');
    const fetch = ticketFetch();

    const result = await runStreakReminders({ database: testDb(), fetch, now: NOW });
    expect(result).toEqual({ users: 1, sent: 1, pruned: 0 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('reaps tokens Expo reports as DeviceNotRegistered', async () => {
    const due = await createUser({ streakDays: 5, streakLastDate: YESTERDAY });
    await registerDeviceToken(testDb(), due.id, 'dead-tok', 'ios');
    const fetch = ticketFetch(new Set(['dead-tok']));

    const result = await runStreakReminders({ database: testDb(), fetch, now: NOW });
    expect(result).toEqual({ users: 1, sent: 0, pruned: 1 });
    expect(await testDb().select().from(deviceTokens)).toHaveLength(0); // dead token gone
  });

  it('no-ops when nobody is at risk', async () => {
    const fetch = vi.fn() as unknown as typeof globalThis.fetch;
    expect(await runStreakReminders({ database: testDb(), fetch, now: NOW })).toEqual({
      users: 0,
      sent: 0,
      pruned: 0,
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});
