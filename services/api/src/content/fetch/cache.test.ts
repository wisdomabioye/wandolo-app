import { mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cachedFetchJson } from './cache.js';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

let cacheDir: string;
beforeEach(() => {
  cacheDir = mkdtempSync(path.join(tmpdir(), 'wandolo-cache-'));
});
afterEach(() => {
  rmSync(cacheDir, { recursive: true, force: true });
});

const URL_A = 'https://example.com/a';

describe('cachedFetchJson', () => {
  it('fetches, caches, and serves the second call from cache (0 extra network)', async () => {
    const fetch = vi.fn(async () => jsonResponse({ hello: 'world' })) as unknown as typeof globalThis.fetch;
    const now = () => 1_000;

    const first = await cachedFetchJson(URL_A, { fetch, cacheDir, now });
    const second = await cachedFetchJson(URL_A, { fetch, cacheDir, now });

    expect(first).toEqual({ hello: 'world' });
    expect(second).toEqual({ hello: 'world' });
    expect(fetch).toHaveBeenCalledTimes(1); // second served from disk
  });

  it('refetches once the entry is older than the TTL', async () => {
    const fetch = vi.fn(async () => jsonResponse({ n: 1 })) as unknown as typeof globalThis.fetch;
    await cachedFetchJson(URL_A, { fetch, cacheDir, ttlMs: 100, now: () => 0 });
    await cachedFetchJson(URL_A, { fetch, cacheDir, ttlMs: 100, now: () => 1_000 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('returns null on a non-OK response (and does not cache)', async () => {
    const fetch = vi.fn(async () => jsonResponse({}, 404)) as unknown as typeof globalThis.fetch;
    expect(await cachedFetchJson(URL_A, { fetch, cacheDir })).toBeNull();
    // A subsequent call still hits the network (nothing was cached).
    await cachedFetchJson(URL_A, { fetch, cacheDir });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('returns null when fetch throws', async () => {
    const fetch = vi.fn(async () => {
      throw new Error('network down');
    }) as unknown as typeof globalThis.fetch;
    expect(await cachedFetchJson(URL_A, { fetch, cacheDir })).toBeNull();
  });
});
