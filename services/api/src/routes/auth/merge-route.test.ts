// Integration test for POST /auth/merge. Real DB. Registers only the
// authenticate plugin + merge route (no OAuth harness needed).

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

const TEST_JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long-xx';
let app!: FastifyInstance;
let signWandoloToken!: (typeof import('../../auth/wandoloJwt.js'))['signWandoloToken'];

beforeAll(async () => {
  if (!integrationTestsEnabled) return;
  vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
  vi.stubEnv('JWT_SECRET', TEST_JWT_SECRET);
  vi.resetModules();

  const Fastify = (await import('fastify')).default;
  const { default: errorHandler } = await import('../../plugins/errorHandler.js');
  const { default: authenticatePlugin } = await import('../../plugins/authenticate.js');
  const { default: mergeRoute } = await import('./merge.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(mergeRoute);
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

let gSeq = 0;
const googleUser = () => {
  gSeq += 1;
  return createUser({ authProvider: 'google', authProviderUid: `g-${gSeq}`, email: `g${gSeq}@x.com` });
};
const tokenFor = (id: string, authProvider: 'anonymous' | 'google') =>
  signWandoloToken({ id, email: null, authProvider });
const merge = (bearer: string, anonymousToken: string) =>
  app.inject({
    method: 'POST',
    url: '/auth/merge',
    headers: { authorization: `Bearer ${bearer}` },
    payload: { anonymousToken },
  });

describe.skipIf(!integrationTestsEnabled)('POST /auth/merge', () => {
  it('merges the anon session into the caller and returns the updated user', async () => {
    const source = await createUser(); // anonymous
    const target = await googleUser();
    const a = await createCountry({ name: 'A', continent: 'Africa' });
    await testDb().insert(userProgress).values({ userId: source.id, countryId: a.id, completed: true });

    const res = await merge(tokenFor(target.id, 'google'), tokenFor(source.id, 'anonymous'));
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.user.id).toBe(target.id);
    expect(body.data.user.countriesExploredCount).toBe(1);
    expect(body.data.user.xpTotal).toBeGreaterThan(0);

    // source soft-deleted, its progress moved to the target
    const [srcRow] = await testDb().select().from(users).where(eq(users.id, source.id));
    expect(srcRow!.deletedAt).not.toBeNull();
    expect(
      await testDb().select().from(userProgress).where(eq(userProgress.userId, target.id)),
    ).toHaveLength(1);
  });

  it('401s on a missing/invalid bearer token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/merge',
      payload: { anonymousToken: 'whatever' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('401s when the anonymous token is not a valid JWT', async () => {
    const target = await googleUser();
    const res = await merge(tokenFor(target.id, 'google'), 'not-a-jwt');
    expect(res.statusCode).toBe(401);
  });

  it('400s when the source token is not an anonymous session', async () => {
    const source = await googleUser();
    const target = await googleUser();
    const res = await merge(tokenFor(target.id, 'google'), tokenFor(source.id, 'google'));
    expect(res.statusCode).toBe(400);
  });

  it('400s when source and target are the same account', async () => {
    const target = await googleUser();
    // an anon-typed token whose id equals the caller → self-merge
    const res = await merge(tokenFor(target.id, 'google'), tokenFor(target.id, 'anonymous'));
    expect(res.statusCode).toBe(400);
  });

  it('is idempotent — a second merge with the same anon token still succeeds (no-op)', async () => {
    const source = await createUser();
    const target = await googleUser();
    const a = await createCountry({ name: 'A', continent: 'Africa' });
    await testDb().insert(userProgress).values({ userId: source.id, countryId: a.id });

    const first = await merge(tokenFor(target.id, 'google'), tokenFor(source.id, 'anonymous'));
    expect(first.statusCode).toBe(200);
    const second = await merge(tokenFor(target.id, 'google'), tokenFor(source.id, 'anonymous'));
    expect(second.statusCode).toBe(200);
    expect(second.json().data.user.countriesExploredCount).toBe(1);
  });
});
