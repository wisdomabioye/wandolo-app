// `pnpm content:images:fetch [CODE...|paths|all]` — E-02b author tool.
//
// Downloads real image binaries for the already-authored R2 keys into
// content/_images/<key>, ready for `pnpm content:images` to upload. Sources:
//   - landmark-*/fact-*  → Wikimedia Commons (no key)
//   - hero/gallery/cover → Unsplash (needs UNSPLASH_ACCESS_KEY; degrades to
//     `no-key` for those entries when unset)
//   - map.png            → not fetched (handled manually)
//
// Search responses cache under content/.cache (7 days); already-staged files
// are skipped, so re-runs resume cheaply under API rate limits. Attribution is
// written to content/_images/_credits.json. Logic lives in
// ./images/fetchBinaries.ts; this is the process + fs/network shim (excluded
// from coverage by the `*.cli.ts` glob).

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { runCli } from '../cli.js';
import { getEnv } from '../config/env.js';
import {
  listCountryYamlFiles,
  loadCountryYaml,
  loadLearningPaths,
  selectCountryFiles,
  STAGING_DIR,
  CONTENT_DIR,
  wantPaths,
} from './contentFiles.js';
import { cachedFetchJson } from './fetch/cache.js';
import {
  fetchEntry,
  mergeCredits,
  planCountryImages,
  planPathImages,
  type BinaryFetchDeps,
  type Credit,
  type EntryResult,
  type EntryStatus,
  type FetchEntry,
} from './images/fetchBinaries.js';

const CACHE_DIR = path.join(CONTENT_DIR, '.cache');
const CREDITS_FILE = path.join(STAGING_DIR, '_credits.json');

// Wikimedia's User-Agent policy requires a descriptive UA with contact info;
// generic/empty UAs are rate-limited harder or blocked. Sent on every request.
const USER_AGENT = 'WandoloContentBot/1.0 (+https://wandolo.com; content@wandolo.com)';
const MAX_DOWNLOAD_ATTEMPTS = 4;
const BASE_BACKOFF_MS = 600;
/** Polite pause between network calls — keeps us under Commons/Unsplash limits. */
const REQUEST_DELAY_MS = 350;

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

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

function buildDeps(): BinaryFetchDeps {
  return {
    searchJson: (url, headers) =>
      cachedFetchJson(url, {
        fetch: globalThis.fetch,
        cacheDir: CACHE_DIR,
        headers: { 'User-Agent': USER_AGENT, ...headers },
      }),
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
        // best-effort attribution ping; never fail the fetch over it
      }
    },
  };
}

async function readCredits(): Promise<Record<string, Credit>> {
  try {
    const parsed: unknown = JSON.parse(await fs.readFile(CREDITS_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, Credit>) : {};
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw err;
  }
}

async function collectEntries(args: string[]): Promise<FetchEntry[]> {
  const files = selectCountryFiles(await listCountryYamlFiles(), args);
  const entries: FetchEntry[] = [];
  for (const file of files) {
    entries.push(...planCountryImages(await loadCountryYaml(file)));
  }
  if (wantPaths(args)) {
    for (const row of await loadLearningPaths()) entries.push(...planPathImages(row));
  }
  return entries;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const entries = await collectEntries(args);
  if (entries.length === 0) {
    console.log('[content:images:fetch] no matching content');
    return;
  }

  const deps = buildDeps();
  if (!deps.unsplashKey) {
    console.log(
      '[content:images:fetch] UNSPLASH_ACCESS_KEY not set — hero/gallery/cover will report no-key (Wikimedia landmark/fact still run).',
    );
  }

  const tally: Record<EntryStatus, number> = {
    fetched: 0,
    skipped: 0,
    'no-result': 0,
    'no-key': 0,
    empty: 0,
  };
  const credits: Credit[] = [];
  const unresolved: EntryResult[] = [];

  for (const entry of entries) {
    let result: EntryResult;
    try {
      result = await fetchEntry(entry, deps);
    } catch (err) {
      console.error(
        `[content:images:fetch] ${entry.key} (${entry.source}) errored: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      process.exitCode = 1;
      continue;
    }
    tally[result.status] += 1;
    if (result.credit) credits.push(result.credit);
    if (result.status === 'no-result' || result.status === 'empty') unresolved.push(result);
    if (result.status === 'fetched') console.log(`[content:images:fetch] ✓ ${entry.key}`);
    // Pace network calls; `skipped`/`no-key` did no I/O, so don't pause for them.
    if (result.status !== 'skipped' && result.status !== 'no-key') await sleep(REQUEST_DELAY_MS);
  }

  if (credits.length > 0) {
    await fs.mkdir(STAGING_DIR, { recursive: true });
    const merged = mergeCredits(await readCredits(), credits);
    await fs.writeFile(CREDITS_FILE, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  }

  console.log(
    `[content:images:fetch] done — fetched ${tally.fetched}, skipped ${tally.skipped}, ` +
      `no-result ${tally['no-result']}, no-key ${tally['no-key']}, empty ${tally.empty}`,
  );
  if (unresolved.length > 0) {
    console.log('[content:images:fetch] NEEDS manual sourcing (no good auto-match):');
    for (const r of unresolved) console.log(`  - ${r.key} (${r.source})`);
  }
  console.log(
    '[content:images:fetch] note: country map.png images are never auto-fetched — source those manually.',
  );
}

runCli(import.meta.url, 'content:images:fetch', main);
