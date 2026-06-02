// In-process league-reset scheduler. Started on server boot (index.ts): runs a
// catch-up tick immediately, then re-checks hourly. Idempotent + catch-up via
// the league_resolutions marker, so restarts and multiple instances are safe —
// no external cron required (the CLI stays available for ops/backfill).

import type { FastifyBaseLogger } from 'fastify';
import { rolloverDueWeek } from '../services/leagues.js';

/** Default cadence — hourly. The tick is cheap (one indexed marker lookup when
 *  nothing is due) and catch-up means we don't need precise week-boundary timing. */
export const LEAGUE_TICK_MS = 60 * 60 * 1000;

export interface LeagueScheduler {
  stop(): void;
}

/** One rollover check. Swallows errors (logs them) so a transient DB blip
 *  never crashes the process; the next tick retries. Exported for testing. */
export async function runLeagueRolloverTick(log: FastifyBaseLogger): Promise<void> {
  try {
    const result = await rolloverDueWeek();
    if (result.rolledOver) {
      log.info(
        { closingWeekId: result.closingWeekId, summary: result.summary },
        'league week rolled over',
      );
    }
  } catch (err) {
    log.error({ err }, 'league rollover tick failed');
  }
}

export function startLeagueScheduler(
  log: FastifyBaseLogger,
  tickMs: number = LEAGUE_TICK_MS,
): LeagueScheduler {
  void runLeagueRolloverTick(log); // catch-up on boot
  const handle = setInterval(() => void runLeagueRolloverTick(log), tickMs);
  // Don't keep the event loop alive solely for this timer.
  handle.unref?.();
  return { stop: () => clearInterval(handle) };
}
