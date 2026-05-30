// E-02 — file-backed cached fetch. Responses are cached to `content/.cache/`
// for 7 days so re-runs make ZERO network calls (acceptance criterion).
// `fetch` + `now` are injected for deterministic testing.

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface CachedFetchDeps {
  fetch: typeof globalThis.fetch;
  cacheDir: string;
  ttlMs?: number;
  now?: () => number;
  /** Extra headers (e.g. Unsplash Authorization) for this request. */
  headers?: Record<string, string>;
}

interface CacheEntry {
  fetchedAt: number;
  url: string;
  body: unknown;
}

function cacheFileFor(cacheDir: string, url: string): string {
  const hash = createHash('sha1').update(url).digest('hex').slice(0, 16);
  return path.join(cacheDir, `${hash}.json`);
}

async function readFresh(file: string, ttlMs: number, now: number): Promise<CacheEntry | null> {
  try {
    const raw = await fs.readFile(file, 'utf8');
    const entry = JSON.parse(raw) as CacheEntry;
    if (now - entry.fetchedAt < ttlMs) return entry;
    return null;
  } catch {
    return null;
  }
}

/**
 * Fetch `url` as JSON, served from a fresh on-disk cache when available.
 * Returns `null` (without throwing) on network/HTTP/parse failure so the
 * orchestrator can skip an unavailable source and still write a skeleton.
 *
 * The cache key is the URL only — NOT `headers`. That's correct for our use
 * (the Unsplash search results are the same for any valid key), but means this
 * MUST NOT be used for responses that vary by credentials/headers.
 */
export async function cachedFetchJson(url: string, deps: CachedFetchDeps): Promise<unknown> {
  const ttlMs = deps.ttlMs ?? DEFAULT_TTL_MS;
  const now = deps.now?.() ?? Date.now();
  const file = cacheFileFor(deps.cacheDir, url);

  const cached = await readFresh(file, ttlMs, now);
  if (cached) return cached.body;

  let body: unknown;
  try {
    const res = await deps.fetch(url, { headers: deps.headers });
    if (!res.ok) return null;
    body = await res.json();
  } catch {
    return null;
  }

  await fs.mkdir(deps.cacheDir, { recursive: true });
  const entry: CacheEntry = { fetchedAt: now, url, body };
  await fs.writeFile(file, JSON.stringify(entry), 'utf8');
  return body;
}
