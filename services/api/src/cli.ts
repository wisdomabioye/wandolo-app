// Shared process-entry plumbing for the seed/content CLIs. Centralizes the
// drift-prone "is this module the script node was launched with?" check so the
// four CLI shims (seed, content:validate/fetch/schema) don't each re-derive it.

import path from 'node:path';

/** True when `importMetaUrl` is the entry script node was invoked with. Pure
 *  (argv passed in) so it's unit-testable without spawning a process. */
export function isCliEntry(importMetaUrl: string, argv1: string | undefined): boolean {
  return Boolean(argv1) && importMetaUrl === `file://${path.resolve(argv1!)}`;
}

/** Run `main` only when invoked directly as a script; render a uniform error +
 *  non-zero exit on failure. No-op when imported (e.g. by tests). */
export function runCli(importMetaUrl: string, prefix: string, main: () => Promise<void>): void {
  if (!isCliEntry(importMetaUrl, process.argv[1])) return;
  main().catch((err) => {
    console.error(`[${prefix}] ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
