// Q-02 — security headers (helmet) + production CORS allowlist behavior.
// NODE_ENV is read at module-eval time in server.ts, so we stub it and
// reset modules before importing buildServer.

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BRAND, url } from '@wandolo/config';

const ALLOWED_EXTRA = 'https://preview.wandolo.com';

let app: FastifyInstance;

beforeAll(async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('CORS_ALLOWED_ORIGINS', ALLOWED_EXTRA);
  vi.stubEnv('JWT_SECRET', 'test-jwt-secret-must-be-at-least-32-chars');
  vi.stubEnv('REDIS_URL', '');
  vi.resetModules();

  const { buildServer } = await import('./server.js');
  app = buildServer();
  await app.ready();
});

afterAll(async () => {
  await app?.close();
  vi.unstubAllEnvs();
});

// Any route works — CORS + helmet hooks run for every request, 404 included.
function inject(headers: Record<string, string>) {
  return app.inject({ method: 'GET', url: '/__no_such_route', headers });
}

describe('helmet security headers', () => {
  it('sets X-Content-Type-Options: nosniff on responses', async () => {
    const res = await inject({});
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('hides the framework via no x-powered-by', async () => {
    const res = await inject({});
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('CORS allowlist (production)', () => {
  it('reflects an allowed first-party web origin', async () => {
    const origin = url(BRAND.webDomain);
    const res = await inject({ origin });
    expect(res.headers['access-control-allow-origin']).toBe(origin);
  });

  it('reflects an allowed extra origin from CORS_ALLOWED_ORIGINS', async () => {
    const res = await inject({ origin: ALLOWED_EXTRA });
    expect(res.headers['access-control-allow-origin']).toBe(ALLOWED_EXTRA);
  });

  it('does not allow an unlisted origin', async () => {
    const res = await inject({ origin: 'https://evil.example.com' });
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
