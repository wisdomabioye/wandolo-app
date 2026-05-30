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
import { parseArgs, run } from './runner.js';
import { formatSummary } from './utils.js';

async function main(): Promise<void> {
  const args = parseArgs(process.argv);
  console.log(
    `[seed] section=${args.section} env=${args.env} dryRun=${args.dryRun} content=${args.contentDir}`,
  );
  const { summaries, exitCode } = await run(args);
  for (const s of summaries) console.log(formatSummary(s));
  process.exit(exitCode);
}

runCli(import.meta.url, 'seed', main);
