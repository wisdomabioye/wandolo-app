// Integration tests for POST/GET /progress/journal (K-01 + K-02).

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  closeTestDb,
  createCountry,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { userProgress } from '../../db/schema/userProgress.js';
import { users } from '../../db/schema/users.js';

const TEST_JWT_SECRET = 'test-jwt-secret-must-be-at-least-32-chars';

let app: FastifyInstance;
let signWandoloToken!: (typeof import('../../auth/wandoloJwt.js'))['signWandoloToken'];

beforeAll(async () => {
  if (!integrationTestsEnabled) return;
  vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
  vi.stubEnv('REDIS_URL', '');
  vi.stubEnv('JWT_SECRET', TEST_JWT_SECRET);
  vi.resetModules();

  const Fastify = (await import('fastify')).default;
  const { default: errorHandler } = await import('../../plugins/errorHandler.js');
  const { default: authenticatePlugin } = await import('../../plugins/authenticate.js');
  const { default: progressRoutes } = await import('./index.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(progressRoutes);
  await app.ready();
  await initTestDb();
});

afterAll(async () => {
  if (!integrationTestsEnabled) return;
  await app?.close();
  await closeTestDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  if (!integrationTestsEnabled) return;
  await truncateAll();
});

interface ToggleEnvelope {
  success: boolean;
  data: {
    progress: {
      id: string;
      savedToJournal: boolean;
      journalNote: string | null;
      journalSavedAt: string | null;
    };
    xpEarned: number;
    newXpTotal: number;
    newLevel: number;
    leveledUp: boolean;
  };
}

interface ListEnvelope {
  success: boolean;
  data: {
    items: Array<{
      progress: { id: string; journalNote: string | null };
      country: { id: string; code: string; name: string };
    }>;
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
  };
}

function authed(
  method: 'POST' | 'GET',
  userId: string,
  url: string,
  body?: Record<string, unknown>,
) {
  const token = signWandoloToken({ id: userId, email: null, authProvider: 'anonymous' });
  const headers: Record<string, string> = { authorization: `Bearer ${token}` };
  if (body !== undefined) headers['content-type'] = 'application/json';
  return app.inject({
    method,
    url,
    headers,
    payload: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe.skipIf(!integrationTestsEnabled)('POST /progress/journal', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/progress/journal' });
    expect(res.statusCode).toBe(401);
  });

  it('rejects when no user_progress row exists for the country', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    const res = await authed('POST', user.id, '/progress/journal', {
      countryId: country.id,
    });
    expect(res.statusCode).toBe(400);
    const body = res.json() as { success: false; error: { code: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('first save → +3 XP, savedToJournal=true, note stored, savedAt set', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    await testDb().insert(userProgress).values({ userId: user.id, countryId: country.id });

    const res = await authed('POST', user.id, '/progress/journal', {
      countryId: country.id,
      note: 'Loved the beaches',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as ToggleEnvelope;
    expect(body.data.xpEarned).toBe(3);
    expect(body.data.newXpTotal).toBe(3);
    expect(body.data.progress.savedToJournal).toBe(true);
    expect(body.data.progress.journalNote).toBe('Loved the beaches');
    expect(body.data.progress.journalSavedAt).not.toBeNull();

    const [u] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(u!.xpTotal).toBe(3);
  });

  it('re-saving without removing yields 0 XP (idempotent, savedAt preserved)', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    await testDb().insert(userProgress).values({ userId: user.id, countryId: country.id });

    const first = await authed('POST', user.id, '/progress/journal', { countryId: country.id });
    const second = await authed('POST', user.id, '/progress/journal', {
      countryId: country.id,
      note: 'Adding a note later',
    });
    const firstBody = first.json() as ToggleEnvelope;
    const secondBody = second.json() as ToggleEnvelope;
    expect(secondBody.data.xpEarned).toBe(0);
    expect(secondBody.data.newXpTotal).toBe(3);
    expect(secondBody.data.progress.journalNote).toBe('Adding a note later');
    expect(secondBody.data.progress.journalSavedAt).toBe(firstBody.data.progress.journalSavedAt);
  });

  it('remove=true clears savedToJournal + note, but KEEPS savedAt (first-save marker)', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    await testDb().insert(userProgress).values({
      userId: user.id,
      countryId: country.id,
      savedToJournal: true,
      journalNote: 'kept this',
      journalSavedAt: new Date(),
    });
    const res = await authed('POST', user.id, '/progress/journal', {
      countryId: country.id,
      remove: true,
    });
    const body = res.json() as ToggleEnvelope;
    expect(body.data.progress.savedToJournal).toBe(false);
    expect(body.data.progress.journalNote).toBeNull();
    expect(body.data.progress.journalSavedAt).not.toBeNull(); // marker preserved
    expect(body.data.xpEarned).toBe(0);
  });

  it('save-after-remove awards 0 XP — the +3 is once per country EVER (no farming loop)', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    await testDb().insert(userProgress).values({ userId: user.id, countryId: country.id });

    await authed('POST', user.id, '/progress/journal', { countryId: country.id }); // +3
    await authed('POST', user.id, '/progress/journal', { countryId: country.id, remove: true });
    const res = await authed('POST', user.id, '/progress/journal', { countryId: country.id }); // re-add
    const body = res.json() as ToggleEnvelope;
    expect(body.data.xpEarned).toBe(0); // NOT re-awarded
    const [u] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(u!.xpTotal).toBe(3); // still just the first award
  });

  it('rejects when remove=true is combined with a note', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    await testDb().insert(userProgress).values({ userId: user.id, countryId: country.id });
    const res = await authed('POST', user.id, '/progress/journal', {
      countryId: country.id,
      remove: true,
      note: 'should be rejected',
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects notes over 100 chars', async () => {
    const user = await createUser();
    const country = await createCountry({ name: 'Brazil', continent: 'South America' });
    await testDb().insert(userProgress).values({ userId: user.id, countryId: country.id });
    const res = await authed('POST', user.id, '/progress/journal', {
      countryId: country.id,
      note: 'a'.repeat(101),
    });
    expect(res.statusCode).toBe(400);
  });
});

describe.skipIf(!integrationTestsEnabled)('GET /progress/journal', () => {
  it('returns saved-only countries newest-first', async () => {
    const user = await createUser();
    const a = await createCountry({ name: 'Argentina', continent: 'South America' });
    const b = await createCountry({ name: 'Brazil', continent: 'South America' });
    const c = await createCountry({ name: 'Chile', continent: 'South America' });

    const t0 = new Date('2026-05-01T00:00:00Z');
    const t1 = new Date('2026-05-02T00:00:00Z');
    await testDb().insert(userProgress).values([
      {
        userId: user.id,
        countryId: a.id,
        savedToJournal: true,
        journalNote: 'older',
        journalSavedAt: t0,
      },
      {
        userId: user.id,
        countryId: b.id,
        savedToJournal: true,
        journalNote: 'newer',
        journalSavedAt: t1,
      },
      // Not saved → should NOT appear.
      { userId: user.id, countryId: c.id },
    ]);

    const res = await authed('GET', user.id, '/progress/journal');
    expect(res.statusCode).toBe(200);
    const body = res.json() as ListEnvelope;
    expect(body.data.items.map((i) => i.country.name)).toEqual(['Brazil', 'Argentina']);
    expect(body.data.total).toBe(2);
    expect(body.data.hasMore).toBe(false);
  });

  it('respects pagination', async () => {
    const user = await createUser();
    const c1 = await createCountry({ name: 'C1', continent: 'Africa' });
    const c2 = await createCountry({ name: 'C2', continent: 'Africa' });
    const c3 = await createCountry({ name: 'C3', continent: 'Africa' });
    await testDb().insert(userProgress).values([
      { userId: user.id, countryId: c1.id, savedToJournal: true, journalSavedAt: new Date('2026-05-01') },
      { userId: user.id, countryId: c2.id, savedToJournal: true, journalSavedAt: new Date('2026-05-02') },
      { userId: user.id, countryId: c3.id, savedToJournal: true, journalSavedAt: new Date('2026-05-03') },
    ]);
    const page1 = await authed('GET', user.id, '/progress/journal?limit=2&page=1');
    const body1 = (page1.json() as ListEnvelope).data;
    expect(body1.items).toHaveLength(2);
    expect(body1.hasMore).toBe(true);

    const page2 = await authed('GET', user.id, '/progress/journal?limit=2&page=2');
    const body2 = (page2.json() as ListEnvelope).data;
    expect(body2.items).toHaveLength(1);
    expect(body2.hasMore).toBe(false);
  });

  it('returns an empty list when the user has no saves', async () => {
    const user = await createUser();
    const res = await authed('GET', user.id, '/progress/journal');
    const body = res.json() as ListEnvelope;
    expect(body.data.items).toEqual([]);
    expect(body.data.total).toBe(0);
  });

  it('does not leak saves from other users', async () => {
    const me = await createUser();
    const other = await createUser();
    const c = await createCountry({ name: 'Brazil', continent: 'South America' });
    await testDb().insert(userProgress).values({
      userId: other.id,
      countryId: c.id,
      savedToJournal: true,
      journalSavedAt: new Date(),
    });
    const res = await authed('GET', me.id, '/progress/journal');
    const body = res.json() as ListEnvelope;
    expect(body.data.items).toEqual([]);
  });
});
