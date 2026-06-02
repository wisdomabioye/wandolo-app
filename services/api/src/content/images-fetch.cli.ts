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

import { runCli } from '../cli.js';
import {
  listCountryYamlFiles,
  loadCountryYaml,
  loadLearningPaths,
  selectCountryFiles,
  STAGING_DIR,
  wantPaths,
} from './contentFiles.js';
import { loadAllCountryCredits, writeCreditsPerFolder } from './images/credits.js';
import { buildFetchDeps } from './images/fetchDeps.js';
import {
  fetchEntry,
  planCountryImages,
  planPathImages,
  type Credit,
  type EntryResult,
  type EntryStatus,
  type FetchEntry,
} from './images/fetchBinaries.js';

/** Polite pause between network calls — keeps us under Commons/Unsplash limits. */
const REQUEST_DELAY_MS = 350;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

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

  const deps = buildFetchDeps();
  if (!deps.unsplashKey) {
    console.log(
      '[content:images:fetch] UNSPLASH_ACCESS_KEY not set — hero/gallery/cover will report no-key (Wikimedia landmark/fact still run).',
    );
  }
  console.log(
    deps.ai
      ? '[content:images:fetch] AI on — LLM query understanding + vision picking (low-confidence picks flagged for review).'
      : '[content:images:fetch] AI off — set OPENROUTER_API_KEY for smarter queries + vision picking.',
  );

  const tally: Record<EntryStatus, number> = {
    fetched: 0,
    skipped: 0,
    'no-result': 0,
    'no-key': 0,
    empty: 0,
  };
  const credits: Credit[] = [];
  const unresolved: EntryResult[] = [];
  const review: EntryResult[] = [];

  // Image identities already claimed — seeded from existing credits so a
  // re-fetched slot avoids photos other (staged) slots already use, then grown
  // as this run fetches. Shared across entries so duplicates are skipped.
  const used = new Set<string>();
  for (const c of Object.values(await loadAllCountryCredits(STAGING_DIR))) {
    if (c.sourceUrl) used.add(c.sourceUrl);
  }

  for (const entry of entries) {
    let result: EntryResult;
    try {
      result = await fetchEntry(entry, deps, used);
    } catch (err) {
      console.error(
        `[content:images:fetch] ${entry.key} (${entry.attempts.map((a) => a.source).join('→')}) errored: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      process.exitCode = 1;
      continue;
    }
    tally[result.status] += 1;
    if (result.credit) credits.push(result.credit);
    if (result.status === 'no-result' || result.status === 'empty') unresolved.push(result);
    if (result.review) review.push(result);
    if (result.status === 'fetched') {
      const conf = result.confidence !== undefined ? ` (vision ${result.confidence.toFixed(2)})` : '';
      console.log(`[content:images:fetch] ✓ ${entry.key}${conf}`);
    }
    // Pace network calls; `skipped`/`no-key` did no I/O, so don't pause for them.
    if (result.status !== 'skipped' && result.status !== 'no-key') await sleep(REQUEST_DELAY_MS);
  }

  if (credits.length > 0) {
    await writeCreditsPerFolder(STAGING_DIR, credits);
  }

  console.log(
    `[content:images:fetch] done — fetched ${tally.fetched}, skipped ${tally.skipped}, ` +
      `no-result ${tally['no-result']}, no-key ${tally['no-key']}, empty ${tally.empty}`,
  );
  if (unresolved.length > 0) {
    console.log('[content:images:fetch] NEEDS manual sourcing (no good auto-match):');
    for (const r of unresolved) console.log(`  - ${r.key} (${r.source})`);
  }
  if (review.length > 0) {
    console.log('[content:images:fetch] REVIEW — vision was unsure, verify (or re-fetch/grab):');
    for (const r of review) {
      console.log(`  - ${r.key} (vision ${r.confidence?.toFixed(2) ?? '?'})`);
    }
  }
  console.log(
    '[content:images:fetch] note: country map.png images are never auto-fetched — source those manually.',
  );
}

runCli(import.meta.url, 'content:images:fetch', main);
