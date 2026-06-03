// Forensic / audit logging (O-02 remainder). Two pieces:
//   - `serviceLogger` — a child logger tagged with the emitting service, so log
//     lines are filterable by `service` in prod JSON.
//   - `logXpAward` — a structured record of every XP grant, the audit trail an
//     abuse investigation (O-07 anti-cheat) reads. Carries no secrets; the
//     redaction in logger.ts still applies.

import type { FastifyBaseLogger } from 'fastify';

/** The XP-granting surfaces — the canonical `source` set for an award event.
 *  Achievement XP is intentionally absent: it's folded into the `challenge` /
 *  `explore` award that unlocked it (and logged under that source), so there's no
 *  separate `achievement` grant to record. */
export const XP_SOURCES = ['explore', 'challenge', 'weekly_challenge', 'journal'] as const;
export type XpSource = (typeof XP_SOURCES)[number];

export interface XpAwardEvent {
  userId: string;
  source: XpSource;
  /** XP granted by this event (>= 0). */
  amount: number;
  /** The user's resulting lifetime total. */
  newTotal: number;
}

/** A child logger tagged with the emitting service for filterable structured logs. */
export function serviceLogger(base: FastifyBaseLogger, service: string): FastifyBaseLogger {
  return base.child({ service });
}

/** Emit a forensic `xp_award` log line. Greppable by `event:'xp_award'` and
 *  filterable by `service:'xp'`; the payload is non-sensitive. */
export function logXpAward(base: FastifyBaseLogger, event: XpAwardEvent): void {
  serviceLogger(base, 'xp').info(
    { event: 'xp_award', ...event },
    `xp_award:${event.source} +${event.amount} -> ${event.newTotal}`,
  );
}
