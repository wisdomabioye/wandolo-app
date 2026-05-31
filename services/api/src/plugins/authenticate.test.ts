import Fastify from 'fastify';
import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetEnvCache } from '../config/env.js';
import { signWandoloToken } from '../auth/wandoloJwt.js';
import authenticatePlugin, {
  _extractBearer,
  _optionalAuth,
  _requireAuth,
} from './authenticate.js';

const TEST_SECRET = 'test-jwt-secret-must-be-at-least-32-chars';

beforeEach(() => {
  process.env.JWT_SECRET = TEST_SECRET;
  resetEnvCache();
});

afterEach(() => {
  resetEnvCache();
});

// ─── extractBearer (pure) ──────────────────────────────────────────────────

describe('extractBearer', () => {
  it('returns the token after the Bearer prefix', () => {
    expect(_extractBearer('Bearer abc.def.ghi')).toBe('abc.def.ghi');
  });

  it('returns null when the header is missing', () => {
    expect(_extractBearer(undefined)).toBeNull();
  });

  it('returns null when the header lacks the Bearer prefix', () => {
    expect(_extractBearer('Token abc')).toBeNull();
    expect(_extractBearer('abc.def')).toBeNull();
  });

  it('returns null when the token is empty after the prefix', () => {
    expect(_extractBearer('Bearer ')).toBeNull();
    expect(_extractBearer('Bearer    ')).toBeNull();
  });
});

// ─── _requireAuth + _optionalAuth (via Fastify) ────────────────────────────

describe('authenticate plugin (Fastify integration)', () => {
  async function buildApp() {
    const app = Fastify();
    await app.register(authenticatePlugin);
    app.get('/secret', { preHandler: app.authenticate }, async (req) => ({
      ok: true,
      user: req.user,
    }));
    app.get('/maybe', { preHandler: app.authenticateOptional }, async (req) => ({
      ok: true,
      user: req.user ?? null,
    }));
    return app;
  }

  it('rejects /secret with AUTH_REQUIRED when no token', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/secret' });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({
      success: false,
      error: { code: 'AUTH_REQUIRED', message: 'Authorization header missing or malformed' },
    });
    await app.close();
  });

  it('rejects /secret with AUTH_REQUIRED on a malformed token', async () => {
    const app = await buildApp();
    const res = await app.inject({
      method: 'GET',
      url: '/secret',
      headers: { authorization: 'Bearer not-a-token' },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('AUTH_REQUIRED');
    await app.close();
  });

  it('rejects /secret with AUTH_EXPIRED on an expired token', async () => {
    const expired = jwt.sign(
      { id: '11111111-2222-3333-4444-555555555555', email: null, authProvider: 'anonymous' },
      TEST_SECRET,
      { algorithm: 'HS256', expiresIn: -1 },
    );
    const app = await buildApp();
    const res = await app.inject({
      method: 'GET',
      url: '/secret',
      headers: { authorization: `Bearer ${expired}` },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('AUTH_EXPIRED');
    await app.close();
  });

  it('decorates request.user when token is valid', async () => {
    const token = signWandoloToken({
      id: '11111111-2222-3333-4444-555555555555',
      email: 'alice@example.com',
      authProvider: 'google',
    });
    const app = await buildApp();
    const res = await app.inject({
      method: 'GET',
      url: '/secret',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      ok: boolean;
      user: { id: string; email: string | null; authProvider: string; iat: number };
    };
    expect(body.ok).toBe(true);
    expect(body.user.id).toBe('11111111-2222-3333-4444-555555555555');
    expect(body.user.email).toBe('alice@example.com');
    expect(body.user.authProvider).toBe('google');
    // `iat` is the JWT issued-at; assert it's a recent unix second.
    const nowSeconds = Math.floor(Date.now() / 1000);
    expect(body.user.iat).toBeGreaterThan(nowSeconds - 60);
    expect(body.user.iat).toBeLessThanOrEqual(nowSeconds);
    await app.close();
  });

  it('authenticateOptional: no header → request.user undefined, request succeeds', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/maybe' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true, user: null });
    await app.close();
  });

  it('authenticateOptional: invalid token → silently ignored', async () => {
    const app = await buildApp();
    const res = await app.inject({
      method: 'GET',
      url: '/maybe',
      headers: { authorization: 'Bearer garbage' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true, user: null });
    await app.close();
  });

  it('authenticateOptional: valid token → request.user populated', async () => {
    const token = signWandoloToken({
      id: '22222222-2222-3333-4444-555555555555',
      email: null,
      authProvider: 'anonymous',
    });
    const app = await buildApp();
    const res = await app.inject({
      method: 'GET',
      url: '/maybe',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().user.id).toBe('22222222-2222-3333-4444-555555555555');
    await app.close();
  });
});

// ─── helpers directly (cover branches without Fastify boilerplate) ─────────

describe('helpers (direct)', () => {
  it('_requireAuth: missing header sends 401 + AUTH_REQUIRED', async () => {
    const sent: Array<{ code: number; payload: unknown }> = [];
    const reply = {
      code(c: number) {
        return {
          send(p: unknown) {
            sent.push({ code: c, payload: p });
            return this;
          },
        };
      },
    };
    await _requireAuth({ headers: {} } as never, reply as never);
    expect(sent[0]?.code).toBe(401);
    expect((sent[0]?.payload as { error: { code: string } }).error.code).toBe('AUTH_REQUIRED');
  });

  it('_optionalAuth: no-op (decoding now happens in the global onRequest hook)', async () => {
    await expect(_optionalAuth()).resolves.toBeUndefined();
  });
});
