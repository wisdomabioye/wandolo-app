// `pnpm content:fetch <CODE...>` — pre-populate country YAML skeletons from
// free public APIs (E-02). API keys come from env only; responses cache to
// content/.cache for 7 days (re-runs make no network calls).
//
// Logic lives in ./fetch/*; this is the process shim (excluded from coverage).

import path from 'node:path';
import { runCli } from '../cli.js';
import { getEnv } from '../config/env.js';
import { fetchCountry } from './fetch/fetcher.js';

const CONTENT_ROOT = path.resolve(process.cwd(), 'content');

async function main(): Promise<void> {
  const codes = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  if (codes.length === 0) {
    throw new Error('usage: content:fetch <CODE> [CODE...]  (e.g. content:fetch NG JP)');
  }
  const deps = {
    fetch: globalThis.fetch,
    cacheDir: path.join(CONTENT_ROOT, '.cache'),
    outDir: path.join(CONTENT_ROOT, 'countries'),
    unsplashKey: getEnv().UNSPLASH_ACCESS_KEY,
  };

  for (const code of codes) {
    try {
      const report = await fetchCountry(code, deps);
      const got = Object.entries(report.sources)
        .filter(([, ok]) => ok)
        .map(([k]) => k)
        .join(', ');
      console.log(`[content:fetch] ${report.code} → ${path.basename(report.file)} (${got})`);
    } catch (err) {
      console.error(`[content:fetch] ${code} failed: ${err instanceof Error ? err.message : String(err)}`);
      process.exitCode = 1;
    }
  }
}

runCli(import.meta.url, 'content:fetch', main);
