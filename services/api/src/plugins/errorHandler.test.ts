// errorHandler envelope behavior + O-01 reportError wiring on 5xx.

import Fastify, { type FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import errorHandler, { AppError } from './errorHandler.js';
import { resetErrorReporter, setErrorReporter } from '../observability/errorReporter.js';

let app: FastifyInstance;

beforeAll(async () => {
  app = Fastify({ logger: false });
  await app.register(errorHandler);
  app.get('/boom', async () => {
    throw new Error('unexpected failure');
  });
  app.get('/known', async () => {
    throw new AppError('NOT_FOUND', 'nope', 'id');
  });
  app.get('/internal', async () => {
    throw new AppError('INTERNAL_ERROR', 'daily picker vanished');
  });
  await app.ready();
});

afterAll(() => app?.close());
afterEach(() => resetErrorReporter());

describe('errorHandler', () => {
  it('renders an AppError as its envelope (with field) and does NOT report it', async () => {
    const spy = vi.fn();
    setErrorReporter({ captureException: spy });
    const res = await app.inject({ method: 'GET', url: '/known' });
    expect(res.statusCode).toBe(404);
    const body = res.json() as { success: false; error: { code: string; field?: string } };
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.error.field).toBe('id');
    expect(spy).not.toHaveBeenCalled(); // expected/handled errors aren't reported
  });

  it('reports a 5xx AppError (INTERNAL_ERROR) just like an unhandled throw', async () => {
    const captured: Array<{ error: unknown; ctx?: { route?: string } }> = [];
    setErrorReporter({ captureException: (error, ctx) => captured.push({ error, ctx }) });
    const res = await app.inject({ method: 'GET', url: '/internal' });
    expect(res.statusCode).toBe(500);
    expect((res.json() as { error: { code: string } }).error.code).toBe('INTERNAL_ERROR');
    expect(captured).toHaveLength(1);
    expect(captured[0]!.ctx?.route).toBe('GET /internal');
  });

  it('renders an unexpected error as INTERNAL_ERROR and reports it with context', async () => {
    const captured: Array<{ error: unknown; ctx?: { route?: string; requestId?: string } }> = [];
    setErrorReporter({ captureException: (error, ctx) => captured.push({ error, ctx }) });
    const res = await app.inject({ method: 'GET', url: '/boom' });
    expect(res.statusCode).toBe(500);
    expect((res.json() as { error: { code: string } }).error.code).toBe('INTERNAL_ERROR');
    expect(captured).toHaveLength(1);
    expect((captured[0]!.error as Error).message).toBe('unexpected failure');
    expect(captured[0]!.ctx?.route).toBe('GET /boom');
    expect(captured[0]!.ctx?.requestId).toBeTruthy();
  });

  it('serves the not-found envelope for unknown routes', async () => {
    const res = await app.inject({ method: 'GET', url: '/missing' });
    expect(res.statusCode).toBe(404);
    expect((res.json() as { error: { code: string } }).error.code).toBe('NOT_FOUND');
  });
});
