// Integration tests for /push/tokens (Phase T). Gated on DATABASE_URL_TEST.

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  closeTestDb,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { deviceTokens } from '../../db/schema/deviceTokens.js';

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
  const { default: pushRoutes } = await import('./index.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));
  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(pushRoutes);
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

function authHeader(userId: string) {
  return {
    authorization: `Bearer ${signWandoloToken({ id: userId, email: null, authProvider: 'google' })}`,
    'content-type': 'application/json',
  };
}

describe.skipIf(!integrationTestsEnabled)('/push/tokens', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/push/tokens' });
    expect(res.statusCode).toBe(401);
  });

  it('registers a token then removes it', async () => {
    const user = await createUser();
    const reg = await app.inject({
      method: 'POST',
      url: '/push/tokens',
      headers: authHeader(user.id),
      payload: JSON.stringify({ token: 'ExponentPushToken[abc]', platform: 'ios' }),
    });
    expect(reg.statusCode).toBe(200);
    expect(await testDb().select().from(deviceTokens).where(eq(deviceTokens.userId, user.id))).toHaveLength(1);

    const del = await app.inject({
      method: 'DELETE',
      url: '/push/tokens',
      headers: authHeader(user.id),
      payload: JSON.stringify({ token: 'ExponentPushToken[abc]' }),
    });
    expect(del.statusCode).toBe(200);
    expect(await testDb().select().from(deviceTokens)).toHaveLength(0);
  });

  it('rejects an invalid platform', async () => {
    const user = await createUser();
    const res = await app.inject({
      method: 'POST',
      url: '/push/tokens',
      headers: authHeader(user.id),
      payload: JSON.stringify({ token: 'tok', platform: 'web' }),
    });
    expect(res.statusCode).toBe(400);
  });
});
