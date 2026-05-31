// Integration tests for the auth routes. Real DB (wandolo_test), stubbed
// OAuth verifiers. Per C-04 + ADR-0002.

import type { FastifyInstance } from 'fastify';
import type { LoginTicket, TokenPayload } from 'google-auth-library';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq, and } from 'drizzle-orm';
import {
  closeTestDb,
  db,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { users } from '../../db/schema/users.js';

const TEST_JWT_SECRET = 'test-jwt-secret-must-be-at-least-32-chars';
const VALID_DEVICE_ID = 'device-id-1234567890abcdef';

// Google stub builder.
type GoogleVerifier = {
  verifyIdToken: (args: { idToken: string; audience: string | string[] }) => Promise<LoginTicket>;
};
function googleVerifier(idToken: string, payload: TokenPayload): GoogleVerifier {
  return {
    verifyIdToken: vi.fn(async ({ idToken: t }) => {
      if (t !== idToken) throw new Error('Google ID token verification failed');
      return { getPayload: () => payload } as unknown as LoginTicket;
    }),
  };
}

let app: FastifyInstance;

beforeAll(async () => {
  if (!integrationTestsEnabled) return;

  // Stub env BEFORE dynamic-importing route modules, so db/client.ts and
  // env.ts pick up the test values at first module load.
  vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
  vi.stubEnv('JWT_SECRET', TEST_JWT_SECRET);
  vi.stubEnv('GOOGLE_IOS_CLIENT_ID', 'ios.test.apps.googleusercontent.com');
  vi.stubEnv('GOOGLE_ANDROID_CLIENT_ID', 'android.test.apps.googleusercontent.com');
  vi.stubEnv('GOOGLE_WEB_CLIENT_ID', 'web.test.apps.googleusercontent.com');
  vi.resetModules();

  const Fastify = (await import('fastify')).default;
  const { default: errorHandler } = await import('../../plugins/errorHandler.js');
  const { default: authenticatePlugin } = await import('../../plugins/authenticate.js');
  const { default: authRoutes } = await import('./index.js');

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(authRoutes, {
    // verifyDeps is configurable per request via test re-registration —
    // for the default app we wire a "fail closed" stub that tests override
    // when they need a successful OAuth verify.
    verifyDeps: { google: googleVerifier('THIS_TOKEN_NEVER_USED_BY_DEFAULT', {} as TokenPayload) },
  });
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

/** Build a fresh Fastify app with a specific Google stub for one test. */
async function buildAppWithGoogle(
  idToken: string,
  payload: TokenPayload,
): Promise<FastifyInstance> {
  const Fastify = (await import('fastify')).default;
  const { default: errorHandler } = await import('../../plugins/errorHandler.js');
  const { default: authenticatePlugin } = await import('../../plugins/authenticate.js');
  const { default: authRoutes } = await import('./index.js');
  const fresh = Fastify();
  await fresh.register(errorHandler);
  await fresh.register(authenticatePlugin);
  await fresh.register(authRoutes, { verifyDeps: { google: googleVerifier(idToken, payload) } });
  await fresh.ready();
  return fresh;
}

// ─── /auth/anonymous ───────────────────────────────────────────────────────

describe.skipIf(!integrationTestsEnabled)('POST /auth/anonymous', () => {
  it('creates a user on first call and returns { token, user }', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: { deviceId: VALID_DEVICE_ID },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(typeof body.data.token).toBe('string');
    expect(body.data.user.authProvider).toBe('anonymous');
    expect(body.data.user.authProviderUid).toBe(VALID_DEVICE_ID);
  });

  it('is idempotent — same deviceId returns same user', async () => {
    const first = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: { deviceId: VALID_DEVICE_ID },
    });
    const second = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: { deviceId: VALID_DEVICE_ID },
    });
    expect(first.json().data.user.id).toBe(second.json().data.user.id);
  });

  it('rejects deviceId shorter than 16 chars', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: { deviceId: 'short' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects missing body', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: {},
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });
});

// ─── /auth/login (OAuth) ───────────────────────────────────────────────────

describe.skipIf(!integrationTestsEnabled)('POST /auth/login (Google)', () => {
  it('creates a new user from Google identity', async () => {
    const fresh = await buildAppWithGoogle('valid-google-token', {
      sub: 'g-uid-1',
      email: 'alice@example.com',
      email_verified: true,
      name: 'Alice',
      picture: 'https://x/alice.png',
    } as TokenPayload);
    const res = await fresh.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { provider: 'google', idToken: 'valid-google-token' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.user.authProvider).toBe('google');
    expect(body.data.user.authProviderUid).toBe('g-uid-1');
    expect(body.data.user.email).toBe('alice@example.com');
    expect(body.data.user.displayName).toBe('Alice');
    await fresh.close();
  });

  it('returns the existing user on repeat login (find-or-create)', async () => {
    const fresh = await buildAppWithGoogle('valid', {
      sub: 'g-uid-2',
      email: 'bob@example.com',
      email_verified: true,
      name: 'Bob',
    } as TokenPayload);
    const first = await fresh.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { provider: 'google', idToken: 'valid' },
    });
    const second = await fresh.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { provider: 'google', idToken: 'valid' },
    });
    expect(first.json().data.user.id).toBe(second.json().data.user.id);
    await fresh.close();
  });

  it('does NOT overwrite existing displayName/avatar on repeat login', async () => {
    const fresh = await buildAppWithGoogle('valid', {
      sub: 'g-uid-3',
      email: 'carol@example.com',
      email_verified: true,
      name: 'Carol',
      picture: 'https://x/orig.png',
    } as TokenPayload);
    const first = await fresh.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { provider: 'google', idToken: 'valid' },
    });
    const userId = first.json().data.user.id;
    // Simulate user-customized display name in DB.
    await db()
      .update(users)
      .set({ displayName: 'Custom Carol', avatarUrl: 'https://x/custom.png' })
      .where(eq(users.id, userId));
    const second = await fresh.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { provider: 'google', idToken: 'valid' },
    });
    expect(second.json().data.user.displayName).toBe('Custom Carol');
    expect(second.json().data.user.avatarUrl).toBe('https://x/custom.png');
    await fresh.close();
  });

  it('returns AUTH_REQUIRED when Google verify throws', async () => {
    const fresh = await buildAppWithGoogle('wrong-token-only', { sub: 'g' } as TokenPayload);
    const res = await fresh.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { provider: 'google', idToken: 'this-does-not-match' },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('AUTH_REQUIRED');
    await fresh.close();
  });

  it('rejects unsupported provider', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { provider: 'anonymous', idToken: 'x' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects empty idToken', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { provider: 'google', idToken: '' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('stores email as null when Google says email_verified=false', async () => {
    const fresh = await buildAppWithGoogle('v', {
      sub: 'g-unverified',
      email: 'unverified@example.com',
      email_verified: false,
      name: 'Unverified',
    } as TokenPayload);
    const res = await fresh.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { provider: 'google', idToken: 'v' },
    });
    expect(res.json().data.user.email).toBeNull();
    await fresh.close();
  });
});

// ─── /auth/upgrade ─────────────────────────────────────────────────────────

describe.skipIf(!integrationTestsEnabled)('PATCH /auth/upgrade', () => {
  it('upgrades anonymous → google in place, preserving user.id', async () => {
    // Step 1: create anonymous user.
    const anonRes = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: { deviceId: VALID_DEVICE_ID },
    });
    const anonId = anonRes.json().data.user.id;
    const anonToken = anonRes.json().data.token;

    // Step 2: upgrade via Google.
    const fresh = await buildAppWithGoogle('upgrade-token', {
      sub: 'g-upgrade-1',
      email: 'dave@example.com',
      email_verified: true,
      name: 'Dave',
      picture: 'https://x/d.png',
    } as TokenPayload);
    const upgradeRes = await fresh.inject({
      method: 'PATCH',
      url: '/auth/upgrade',
      headers: { authorization: `Bearer ${anonToken}` },
      payload: { provider: 'google', idToken: 'upgrade-token' },
    });
    expect(upgradeRes.statusCode).toBe(200);
    const upgraded = upgradeRes.json().data.user;
    expect(upgraded.id).toBe(anonId);
    expect(upgraded.authProvider).toBe('google');
    expect(upgraded.email).toBe('dave@example.com');
    expect(upgraded.displayName).toBe('Dave');
    await fresh.close();
  });

  it('returns ACCOUNT_ALREADY_LINKED (409) when Google sub is on another row', async () => {
    // Step 1: create user A via anonymous + upgrade to google.
    const aAnon = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: { deviceId: 'device-aaaaaaaaaaaaaaaa' },
    });
    const fresh = await buildAppWithGoogle('user-a-token', {
      sub: 'g-shared',
      email: 'a@example.com',
      email_verified: true,
    } as TokenPayload);
    await fresh.inject({
      method: 'PATCH',
      url: '/auth/upgrade',
      headers: { authorization: `Bearer ${aAnon.json().data.token}` },
      payload: { provider: 'google', idToken: 'user-a-token' },
    });

    // Step 2: create user B via anonymous, attempt upgrade with SAME google sub.
    const bAnon = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: { deviceId: 'device-bbbbbbbbbbbbbbbb' },
    });
    const conflict = await fresh.inject({
      method: 'PATCH',
      url: '/auth/upgrade',
      headers: { authorization: `Bearer ${bAnon.json().data.token}` },
      payload: { provider: 'google', idToken: 'user-a-token' },
    });
    expect(conflict.statusCode).toBe(409);
    expect(conflict.json().error.code).toBe('ACCOUNT_ALREADY_LINKED');
    await fresh.close();
  });

  it('respects Apple-style explicit fullName override', async () => {
    const anon = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: { deviceId: 'device-1111111111111111' },
    });
    const fresh = await buildAppWithGoogle('t', {
      sub: 'g-fullname',
      email: 'e@e.com',
      email_verified: true,
      name: 'Provider Name',
    } as TokenPayload);
    const res = await fresh.inject({
      method: 'PATCH',
      url: '/auth/upgrade',
      headers: { authorization: `Bearer ${anon.json().data.token}` },
      payload: { provider: 'google', idToken: 't', fullName: 'Explicit Override' },
    });
    expect(res.json().data.user.displayName).toBe('Explicit Override');
    await fresh.close();
  });

  it('rejects without authorization (AUTH_REQUIRED)', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/auth/upgrade',
      payload: { provider: 'google', idToken: 'x' },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('AUTH_REQUIRED');
  });

  it('rejects when OAuth verify throws (AUTH_REQUIRED) — covers upgrade catch branch', async () => {
    const anon = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: { deviceId: VALID_DEVICE_ID },
    });
    const fresh = await buildAppWithGoogle('valid-only-token', {
      sub: 'g',
      email: 'x@y.z',
      email_verified: true,
    } as TokenPayload);
    const res = await fresh.inject({
      method: 'PATCH',
      url: '/auth/upgrade',
      headers: { authorization: `Bearer ${anon.json().data.token}` },
      payload: { provider: 'google', idToken: 'wrong-token' },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('AUTH_REQUIRED');
    await fresh.close();
  });

  it('rejects malformed upgrade body (VALIDATION_ERROR)', async () => {
    const anon = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: { deviceId: VALID_DEVICE_ID },
    });
    const res = await app.inject({
      method: 'PATCH',
      url: '/auth/upgrade',
      headers: { authorization: `Bearer ${anon.json().data.token}` },
      payload: { provider: 'anonymous', idToken: 'x' }, // invalid: provider must be google|apple
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });
});

// ─── /auth/me ──────────────────────────────────────────────────────────────

describe.skipIf(!integrationTestsEnabled)('GET /auth/me', () => {
  it('returns the current user', async () => {
    const anon = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: { deviceId: VALID_DEVICE_ID },
    });
    const token = anon.json().data.token;
    const res = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.user.id).toBe(anon.json().data.user.id);
  });

  it('returns AUTH_REQUIRED without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/auth/me' });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('AUTH_REQUIRED');
  });

  it('returns AUTH_REQUIRED when user row was deleted between token issuance and request', async () => {
    const anon = await app.inject({
      method: 'POST',
      url: '/auth/anonymous',
      payload: { deviceId: VALID_DEVICE_ID },
    });
    const token = anon.json().data.token;
    // Simulate row deletion (Q-07 hard-delete or admin action).
    await db()
      .delete(users)
      .where(
        and(eq(users.authProvider, 'anonymous'), eq(users.authProviderUid, VALID_DEVICE_ID)),
      );
    const res = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(401);
  });
});
