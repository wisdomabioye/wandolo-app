// Seed CLI entry point. Per build-stages/B.md §B-09.
//
// Usage:
//   pnpm seed:countries [--env=dev|staging|prod] [--dry-run]
//   pnpm seed:questions   ...
//   pnpm seed:achievements ...
//   pnpm seed:paths        ...
//   pnpm seed:daily        ...
//   pnpm seed:all          ...
//
// All testable logic lives in ./runner.ts; this file is only the
// process-entry shim. Excluded from coverage (mirrors src/index.ts pattern).

import { runCli } from '../../cli.js';
import { flushContentCaches } from '../../cache.js';
import { parseArgs, run } from './runner.js';
import { formatSummary } from './utils.js';

async function main(): Promise<void> {
  const args = parseArgs(process.argv);
  console.log(
    `[seed] section=${args.section} env=${args.env} dryRun=${args.dryRun} content=${args.contentDir}`,
  );
  const { summaries, exitCode } = await run(args);
  for (const s of summaries) console.log(formatSummary(s));
  // Invalidate the Redis content caches so the re-seed is visible immediately
  // (country detail is cached 12h; without this the API serves stale URLs).
  if (!args.dryRun) {
    const flushed = await flushContentCaches(summaries.map((s) => s.table));
    if (flushed.length > 0) console.log(`[seed] flushed caches: ${flushed.join(', ')}`);
  }
  process.exit(exitCode);
}

runCli(import.meta.url, 'seed', main);
