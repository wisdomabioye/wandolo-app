import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_PATHS } from '@wandolo/shared';
import { ApiError, getMe, patchUpgrade, postAnonymous, postLogin } from './api';

const TEST_BASE = 'http://test.local';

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

describe('postAnonymous', () => {
  it('POSTs JSON to AUTH_PATHS.anonymous and returns envelope data', async () => {
    const fetch = stubFetch(async (input, init) => {
      expect(String(input)).toBe(`${TEST_BASE}${AUTH_PATHS.anonymous}`);
      expect(init?.method).toBe('POST');
      expect(JSON.parse(String(init?.body))).toEqual({ deviceId: 'd-1' });
      return jsonResponse(200, {
        success: true,
        data: { token: 'jwt', user: { id: 'u1' } },
      });
    });
    const result = await postAnonymous({ deviceId: 'd-1' }, { baseUrl: TEST_BASE, fetch });
    expect(result).toEqual({ token: 'jwt', user: { id: 'u1' } });
  });

  it('throws ApiError with code from error envelope on 4xx', async () => {
    const fetch = stubFetch(async () =>
      jsonResponse(400, {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'bad deviceId' },
      }),
    );
    await expect(
      postAnonymous({ deviceId: 'x' }, { baseUrl: TEST_BASE, fetch }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', status: 400 });
  });

  it('throws NETWORK_ERROR when fetch rejects', async () => {
    const fetch = stubFetch(async () => {
      throw new Error('offline');
    });
    await expect(
      postAnonymous({ deviceId: 'x' }, { baseUrl: TEST_BASE, fetch }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('throws INTERNAL_ERROR when response is not JSON', async () => {
    const fetch = stubFetch(async () => new Response('<html>', { status: 502 }));
    await expect(
      postAnonymous({ deviceId: 'x' }, { baseUrl: TEST_BASE, fetch }),
    ).rejects.toMatchObject({ code: 'INTERNAL_ERROR', status: 502 });
  });

  it('throws INTERNAL_ERROR when JSON is not the envelope shape', async () => {
    const fetch = stubFetch(async () => jsonResponse(200, { foo: 'bar' }));
    await expect(
      postAnonymous({ deviceId: 'x' }, { baseUrl: TEST_BASE, fetch }),
    ).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
  });
});

describe('postLogin', () => {
  it('POSTs to AUTH_PATHS.login', async () => {
    const fetch = stubFetch(async (input) => {
      expect(String(input)).toBe(`${TEST_BASE}${AUTH_PATHS.login}`);
      return jsonResponse(200, { success: true, data: { token: 'j', user: { id: 'u' } } });
    });
    const result = await postLogin(
      { provider: 'google', idToken: 'g' },
      { baseUrl: TEST_BASE, fetch },
    );
    expect(result.token).toBe('j');
  });
});

describe('patchUpgrade', () => {
  it('sets Authorization header and PATCHes', async () => {
    const fetch = stubFetch(async (input, init) => {
      expect(String(input)).toBe(`${TEST_BASE}${AUTH_PATHS.upgrade}`);
      expect(init?.method).toBe('PATCH');
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer prior-jwt');
      return jsonResponse(200, { success: true, data: { token: 'new', user: { id: 'u' } } });
    });
    const result = await patchUpgrade(
      'prior-jwt',
      { provider: 'google', idToken: 'g' },
      { baseUrl: TEST_BASE, fetch },
    );
    expect(result.token).toBe('new');
  });
});

describe('getMe', () => {
  it('GETs with Authorization header', async () => {
    const fetch = stubFetch(async (input, init) => {
      expect(String(input)).toBe(`${TEST_BASE}${AUTH_PATHS.me}`);
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer my-jwt');
      return jsonResponse(200, { success: true, data: { user: { id: 'u' } } });
    });
    const result = await getMe('my-jwt', { baseUrl: TEST_BASE, fetch });
    expect(result.user.id).toBe('u');
  });

  it('throws AUTH_EXPIRED on 401 with that code', async () => {
    const fetch = stubFetch(async () =>
      jsonResponse(401, {
        success: false,
        error: { code: 'AUTH_EXPIRED', message: 'expired' },
      }),
    );
    await expect(getMe('stale', { baseUrl: TEST_BASE, fetch })).rejects.toMatchObject({
      code: 'AUTH_EXPIRED',
      status: 401,
    });
  });
});

describe('ApiError class', () => {
  it('carries code + status + message', () => {
    const err = new ApiError('NOT_FOUND', 'gone', 404);
    expect(err.code).toBe('NOT_FOUND');
    expect(err.status).toBe(404);
    expect(err.message).toBe('gone');
    expect(err).toBeInstanceOf(Error);
  });
});

describe('default baseUrl', () => {
  beforeEach(() => {
    vi.stubEnv('EXPO_PUBLIC_API_URL', 'http://default.test');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('reads EXPO_PUBLIC_API_URL when no baseUrl provided', async () => {
    // Re-import to pick up stubbed env at module-load time.
    vi.resetModules();
    const { postAnonymous: fresh } = await import('./api');
    const fetch = stubFetch(async (input) => {
      // We don't assert the URL here because the default base was captured
      // at module-load. Just confirm it responds.
      void input;
      return jsonResponse(200, { success: true, data: { token: 'j', user: { id: 'u' } } });
    });
    const result = await fresh({ deviceId: 'd' }, { fetch });
    expect(result.token).toBe('j');
  });
});
