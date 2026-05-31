import { describe, expect, it, vi } from 'vitest';
import { USERS_PATHS } from '@wandolo/shared';
import { deleteUserMe, patchUserMe } from './users';

const BASE = 'http://t';

function jsonOk(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('patchUserMe', () => {
  it('PATCHes JSON body with bearer token', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(`${BASE}${USERS_PATHS.me}`);
      expect(init?.method).toBe('PATCH');
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer jwt');
      expect(headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(String(init?.body))).toEqual({ displayName: 'Globe' });
      return jsonOk({ user: { id: 'u1', displayName: 'Globe' } });
    }) as unknown as typeof globalThis.fetch;

    const out = await patchUserMe('jwt', { displayName: 'Globe' }, { baseUrl: BASE, fetch });
    expect((out.user as { displayName: string }).displayName).toBe('Globe');
  });
});

describe('deleteUserMe', () => {
  it('DELETEs with bearer token, no body', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(`${BASE}${USERS_PATHS.me}`);
      expect(init?.method).toBe('DELETE');
      expect(init?.body).toBeUndefined();
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer jwt');
      return jsonOk({ ok: true });
    }) as unknown as typeof globalThis.fetch;

    const out = await deleteUserMe('jwt', { baseUrl: BASE, fetch });
    expect(out.ok).toBe(true);
  });
});
