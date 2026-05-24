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

import path from 'node:path';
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

const invokedDirectly =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url === `file://${path.resolve(process.argv[1])}`;

if (invokedDirectly) {
  main().catch((err) => {
    console.error(`[seed] ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
