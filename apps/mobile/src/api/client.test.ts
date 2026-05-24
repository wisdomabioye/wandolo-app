import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authHeaders, jsonHeaders, request } from './client';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function stubFetch(impl: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) {
  return vi.fn(impl) as unknown as typeof globalThis.fetch;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('jsonHeaders', () => {
  it('produces JSON content-type without auth by default', () => {
    expect(jsonHeaders()).toEqual({ 'Content-Type': 'application/json' });
  });
  it('attaches bearer token when provided', () => {
    expect(jsonHeaders('jwt')).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer jwt',
    });
  });
});

describe('authHeaders', () => {
  it('returns empty when no token', () => {
    expect(authHeaders()).toEqual({});
  });
  it('attaches bearer token when provided', () => {
    expect(authHeaders('jwt')).toEqual({ Authorization: 'Bearer jwt' });
  });
});

describe('request', () => {
  it('returns envelope data on success', async () => {
    const fetch = stubFetch(async () => jsonResponse(200, { success: true, data: { v: 1 } }));
    await expect(request<{ v: number }>('/p', { method: 'GET' }, { baseUrl: 'http://x', fetch })).resolves.toEqual({ v: 1 });
  });

  it('throws ApiError on envelope error', async () => {
    const fetch = stubFetch(async () =>
      jsonResponse(400, { success: false, error: { code: 'VALIDATION_ERROR', message: 'bad' } }),
    );
    await expect(
      request('/p', { method: 'GET' }, { baseUrl: 'http://x', fetch }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', status: 400 });
  });

  it('throws NETWORK_ERROR when fetch rejects', async () => {
    const fetch = stubFetch(async () => {
      throw new Error('boom');
    });
    await expect(request('/p', { method: 'GET' }, { baseUrl: 'http://x', fetch })).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('throws INTERNAL_ERROR on non-JSON', async () => {
    const fetch = stubFetch(async () =>
      new Response('<html>', { status: 502, headers: { 'content-type': 'text/html' } }),
    );
    await expect(request('/p', { method: 'GET' }, { baseUrl: 'http://x', fetch })).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
      status: 502,
    });
  });

  it('throws INTERNAL_ERROR on malformed envelope', async () => {
    const fetch = stubFetch(async () => jsonResponse(200, { nope: true }));
    await expect(request('/p', { method: 'GET' }, { baseUrl: 'http://x', fetch })).rejects.toBeInstanceOf(ApiError);
  });
});
