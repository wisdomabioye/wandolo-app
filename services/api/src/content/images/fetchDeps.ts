// Shared real-world effects for the image author CLIs (content:images:fetch and
// content:images:grab): cached JSON search, retrying download, fs staging, and
// the Unsplash key/ping. Kept out of the *.cli.ts shims so both commands share
// one implementation.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { getEnv } from '../../config/env.js';
import { CONTENT_DIR, STAGING_DIR } from '../contentFiles.js';
import { cachedFetchJson } from '../fetch/cache.js';
import type { BinaryFetchDeps } from './fetchBinaries.js';
import { DEFAULT_TEXT_MODEL, DEFAULT_VISION_MODEL, type AiClient, type ChatMessage } from './ai.js';

export const CACHE_DIR = path.join(CONTENT_DIR, '.cache');

// Wikimedia's User-Agent policy requires a descriptive UA with contact info;
// generic/empty UAs are rate-limited harder or blocked. Sent on every request.
const USER_AGENT = 'WandoloContentBot/1.0 (+https://wandolo.com; content@wandolo.com)';
const MAX_DOWNLOAD_ATTEMPTS = 4;
const MAX_SEARCH_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 600;

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Cached JSON search that retries a TRANSIENT failure. `cachedFetchJson`
 *  returns null on a network error / non-2xx; a legitimate empty result is a
 *  non-null body, so only nulls (failures) are retried — otherwise a one-off
 *  blip surfaces as a misleading "no image / no result". */
async function searchWithRetry(
  url: string,
  headers?: Record<string, string>,
): Promise<unknown> {
  for (let attempt = 1; ; attempt += 1) {
    const result = await cachedFetchJson(url, {
      fetch: globalThis.fetch,
      cacheDir: CACHE_DIR,
      headers: { 'User-Agent': USER_AGENT, ...headers },
    });
    if (result !== null || attempt >= MAX_SEARCH_ATTEMPTS) return result;
    await sleep(BASE_BACKOFF_MS * attempt);
  }
}

/** Backoff for attempt N, honoring a `Retry-After` header (seconds) when present. */
function retryDelayMs(res: Response | null, attempt: number): number {
  const header = res?.headers.get('retry-after');
  const retryAfter = header ? Number(header) : NaN;
  if (Number.isFinite(retryAfter) && retryAfter >= 0) return retryAfter * 1000;
  return BASE_BACKOFF_MS * 2 ** (attempt - 1);
}

/** Download bytes, retrying transient network errors and HTTP 429. A definitive
 *  non-2xx (404/403/…) throws immediately — no point retrying a wrong URL. */
async function downloadWithRetry(url: string, attempt = 1): Promise<Uint8Array> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  } catch (err) {
    if (attempt < MAX_DOWNLOAD_ATTEMPTS) {
      await sleep(retryDelayMs(null, attempt));
      return downloadWithRetry(url, attempt + 1);
    }
    throw err;
  }
  if (res.ok) return new Uint8Array(await res.arrayBuffer());
  if (res.status === 429 && attempt < MAX_DOWNLOAD_ATTEMPTS) {
    await sleep(retryDelayMs(res, attempt));
    return downloadWithRetry(url, attempt + 1);
  }
  throw new Error(`download failed ${res.status} ${res.statusText}: ${url}`);
}

/** The injected effects both image CLIs run against the real network + fs. */
export function buildFetchDeps(): BinaryFetchDeps {
  return {
    searchJson: (url, headers) => searchWithRetry(url, headers),
    download: (url) => downloadWithRetry(url),
    exists: async (key) => {
      try {
        await fs.access(path.join(STAGING_DIR, key));
        return true;
      } catch {
        return false;
      }
    },
    write: async (key, bytes) => {
      const file = path.join(STAGING_DIR, key);
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, bytes);
    },
    unsplashKey: getEnv().UNSPLASH_ACCESS_KEY,
    triggerDownload: async (url, headers) => {
      try {
        await fetch(url, { headers });
      } catch {
        // best-effort attribution ping; never fail over it
      }
    },
    ai: buildAiClient(),
  };
}

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

/** The real OpenRouter (OpenAI-compatible) chat client, or `undefined` when no
 *  OPENROUTER_API_KEY is set — in which case the fetcher runs its heuristic
 *  query + title-ranking path unchanged. */
export function buildAiClient(): AiClient | undefined {
  const env = getEnv();
  const key = env.OPENROUTER_API_KEY;
  if (!key) return undefined;
  return {
    textModel: env.OPENROUTER_MODEL ?? DEFAULT_TEXT_MODEL,
    visionModel: env.OPENROUTER_VISION_MODEL ?? DEFAULT_VISION_MODEL,
    chat: async (messages: ChatMessage[], model: string): Promise<string> => {
      const res = await globalThis.fetch(OPENROUTER_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          // OpenRouter attribution headers (optional, recommended).
          'HTTP-Referer': 'https://wandolo.com',
          'X-Title': 'Wandolo content tooling',
        },
        body: JSON.stringify({ model, messages, max_tokens: 600, temperature: 0 }),
      });
      if (!res.ok) {
        throw new Error(`OpenRouter ${res.status}: ${(await res.text()).slice(0, 300)}`);
      }
      const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      return json.choices?.[0]?.message?.content ?? '';
    },
  };
}
