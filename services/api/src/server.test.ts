import { describe, it, expect, beforeEach, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
  // Default: env empty so pings return 'skipped' and we don't try real network.
  vi.stubEnv('DATABASE_URL', '');
  vi.stubEnv('REDIS_URL', '');
});

describe('buildServer()', () => {
  it('returns a Fastify instance with logger configured', async () => {
    const { buildServer } = await import('./server');
    const app = buildServer();
    expect(app).toBeDefined();
    expect(typeof app.inject).toBe('function');
    await app.close();
  });
});

describe('GET /health', () => {
  it('returns success envelope with db + redis "skipped" when env unset', async () => {
    const { buildServer } = await import('./server');
    const app = buildServer();
    try {
      const res = await app.inject({ method: 'GET', url: '/health' });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.ok).toBe(true);
      expect(body.data.db).toBe('skipped');
      expect(body.data.redis).toBe('skipped');
      expect(body.data.uptimeSec).toBeTypeOf('number');
      expect(body.data.uptimeSec).toBeGreaterThanOrEqual(0);
      expect(body.data.version).toBeTypeOf('string');
    } finally {
      await app.close();
    }
  });

  it('reports db/redis "fail" when env points at unreachable hosts', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://u:p@db.invalid.test:5432/x');
    vi.stubEnv('REDIS_URL', 'redis://localhost:1');
    const { buildServer } = await import('./server');
    const { closeConnections } = await import('./db/client');
    const app = buildServer();
    try {
      const res = await app.inject({ method: 'GET', url: '/health' });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      // /health always returns 200; ok=false signals component failure.
      expect(body.data.ok).toBe(false);
      expect(body.data.db).toBe('fail');
      expect(body.data.redis).toBe('fail');
    } finally {
      await app.close();
      await closeConnections();
    }
  }, 20000);
});

describe('404 handler', () => {
  it('wraps unknown routes in the NOT_FOUND envelope', async () => {
    const { buildServer } = await import('./server');
    const app = buildServer();
    try {
      const res = await app.inject({ method: 'GET', url: '/this/does/not/exist' });
      expect(res.statusCode).toBe(404);
      const body = res.json();
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('NOT_FOUND');
      expect(body.error.message).toContain('/this/does/not/exist');
    } finally {
      await app.close();
    }
  });

  it('reports the request method in the 404 message', async () => {
    const { buildServer } = await import('./server');
    const app = buildServer();
    try {
      const res = await app.inject({ method: 'POST', url: '/nope' });
      expect(res.statusCode).toBe(404);
      const body = res.json();
      expect(body.error.message).toContain('POST');
    } finally {
      await app.close();
    }
  });
});

describe('AppError + error handler', () => {
  it('AppError captures code / message / optional field', async () => {
    const { AppError } = await import('./server');
    const e = new AppError('PREMIUM_REQUIRED', 'pay up', 'foo');
    expect(e.code).toBe('PREMIUM_REQUIRED');
    expect(e.message).toBe('pay up');
    expect(e.field).toBe('foo');
    expect(e instanceof Error).toBe(true);
  });

  it('AppError without field has field=undefined', async () => {
    const { AppError } = await import('./server');
    const e = new AppError('RATE_LIMITED', 'slow down');
    expect(e.field).toBeUndefined();
  });

  it('routes that throw AppError respond with the right status + envelope', async () => {
    const { buildServer, AppError } = await import('./server');
    const app = buildServer();
    app.get('/explode', async () => {
      throw new AppError('DAILY_LIMIT_REACHED', 'too many');
    });
    try {
      const res = await app.inject({ method: 'GET', url: '/explode' });
      // 03-ARCH §10 maps DAILY_LIMIT_REACHED → 403.
      expect(res.statusCode).toBe(403);
      const body = res.json();
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('DAILY_LIMIT_REACHED');
      expect(body.error.message).toBe('too many');
    } finally {
      await app.close();
    }
  });

  it('AppError with `field` surfaces it on the response', async () => {
    const { buildServer, AppError } = await import('./server');
    const app = buildServer();
    app.get('/bad-input', async () => {
      throw new AppError('VALIDATION_ERROR', 'name too long', 'displayName');
    });
    try {
      const res = await app.inject({ method: 'GET', url: '/bad-input' });
      expect(res.statusCode).toBe(400);
      const body = res.json();
      expect(body.error.field).toBe('displayName');
    } finally {
      await app.close();
    }
  });

  it('Fastify schema validation errors map to VALIDATION_ERROR envelope', async () => {
    const { buildServer } = await import('./server');
    const app = buildServer();
    app.post(
      '/strict',
      {
        schema: {
          body: {
            type: 'object',
            required: ['name'],
            properties: { name: { type: 'string' } },
          },
        },
      },
      async () => ({ ok: true }),
    );
    try {
      const res = await app.inject({ method: 'POST', url: '/strict', payload: {} });
      expect(res.statusCode).toBe(400);
      const body = res.json();
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.field).toBeTypeOf('string');
    } finally {
      await app.close();
    }
  });

  it('unhandled errors map to INTERNAL_ERROR (500) envelope', async () => {
    const { buildServer } = await import('./server');
    const app = buildServer();
    app.get('/boom', async () => {
      throw new Error('something bad');
    });
    try {
      const res = await app.inject({ method: 'GET', url: '/boom' });
      expect(res.statusCode).toBe(500);
      const body = res.json();
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INTERNAL_ERROR');
    } finally {
      await app.close();
    }
  });

  it('in dev, internal-error message leaks the original error.message', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const { buildServer } = await import('./server');
    const app = buildServer();
    app.get('/boom', async () => {
      throw new Error('the inner truth');
    });
    try {
      const res = await app.inject({ method: 'GET', url: '/boom' });
      const body = res.json();
      expect(body.error.message).toBe('the inner truth');
    } finally {
      await app.close();
    }
  });

  it('in production, internal-error message is sanitized', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const { buildServer } = await import('./server');
    const app = buildServer();
    app.get('/boom', async () => {
      throw new Error('do not show users');
    });
    try {
      const res = await app.inject({ method: 'GET', url: '/boom' });
      const body = res.json();
      expect(body.error.message).not.toContain('do not show users');
      expect(body.error.message).toMatch(/something went wrong/i);
    } finally {
      await app.close();
    }
  });
});
