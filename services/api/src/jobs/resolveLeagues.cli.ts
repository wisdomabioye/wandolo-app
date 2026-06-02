// `pnpm job:resolve-leagues` — manual/ops trigger for the weekly league reset.
// The API self-schedules this in-process (jobs/leagueScheduler.ts), so this CLI
// is for backfill or running the reset from an external scheduler. It calls the
// same marker-guarded `rolloverDueWeek`, so it's safe alongside the scheduler
// (a no-op if the week was already rolled over).
//
// All testable logic lives in `services/leagues.ts`; this is the entry shim
// (excluded from coverage by the `*.cli.ts` glob, like the seed/purge CLIs).

import { runCli } from '../cli.js';
import { rolloverDueWeek } from '../services/leagues.js';

async function main(): Promise<void> {
  const r = await rolloverDueWeek();
  if (!r.rolledOver) {
    console.log(`[resolve-leagues] ${r.closingWeekId} already rolled over — nothing to do`);
  } else {
    const s = r.summary!;
    console.log(
      `[resolve-leagues] ${r.closingWeekId} → ${r.nextWeekId}: ` +
        `${s.active} active in ${s.cohorts} cohort(s) (${s.dropped} inactive dropped) — ` +
        `${s.promoted} promoted, ${s.relegated} relegated, ${s.stayed} stayed`,
    );
  }
  // postgres-js keeps the event loop alive; exit explicitly (matches seed CLI).
  process.exit(0);
}

runCli(import.meta.url, 'resolve-leagues', main);
