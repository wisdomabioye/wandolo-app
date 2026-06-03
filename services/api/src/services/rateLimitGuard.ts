// O-07 anti-cheat enforcement wrapper. Keeps `antiCheat.ts` a pure predicate;
// this is the impure edge that LOGS the abuse (forensic trail) and REJECTS the
// request when a per-user rate window is crossed. Callers thread in the recent
// event timestamps (pulled from `challenge_results` / `user_progress_visits`).

import type { FastifyBaseLogger } from 'fastify';
import { AppError } from '../plugins/errorHandler.js';
import { exceedsRateThreshold, type RateWindow } from './antiCheat.js';
import { serviceLogger } from './forensicLog.js';

export interface RateGuardArgs {
  logger: FastifyBaseLogger;
  userId: string;
  /** Surface name for the forensic log, e.g. `challenge_submit`. */
  surface: string;
  recent: readonly Date[];
  window: RateWindow;
  now?: Date;
}

/** Throw RATE_LIMITED (+ a forensic `anti_cheat_rate_exceeded` log) when the
 *  user's recent activity crosses the window; otherwise no-op. */
export function assertWithinRate(args: RateGuardArgs): void {
  if (!exceedsRateThreshold(args.recent, args.window, args.now)) return;
  serviceLogger(args.logger, 'anti-cheat').warn(
    {
      event: 'anti_cheat_rate_exceeded',
      userId: args.userId,
      surface: args.surface,
      threshold: args.window.threshold,
      windowMs: args.window.windowMs,
    },
    `anti_cheat: ${args.surface} rate exceeded`,
  );
  throw new AppError('RATE_LIMITED', 'Too many attempts in a short time — slow down.');
}
