import { describe, expect, it, vi } from 'vitest';
import type { FastifyBaseLogger } from 'fastify';
import { logXpAward, serviceLogger, XP_SOURCES } from './forensicLog.js';

/** Minimal logger stub capturing child() tags + info() payloads. */
function makeLogger() {
  const info = vi.fn();
  const child = vi.fn();
  const logger = { info, child } as unknown as FastifyBaseLogger;
  child.mockReturnValue(logger);
  return { logger, info, child };
}

describe('serviceLogger', () => {
  it('creates a child logger tagged with the service', () => {
    const { logger, child } = makeLogger();
    serviceLogger(logger, 'xp');
    expect(child).toHaveBeenCalledWith({ service: 'xp' });
  });
});

describe('logXpAward', () => {
  it('emits a structured xp_award event under the xp service child', () => {
    const { logger, info, child } = makeLogger();
    logXpAward(logger, { userId: 'u1', source: 'weekly_challenge', amount: 12, newTotal: 112 });
    expect(child).toHaveBeenCalledWith({ service: 'xp' });
    expect(info).toHaveBeenCalledWith(
      { event: 'xp_award', userId: 'u1', source: 'weekly_challenge', amount: 12, newTotal: 112 },
      expect.stringContaining('xp_award:weekly_challenge'),
    );
  });

  it('exposes every XP-granting source (achievement XP folds into challenge/explore)', () => {
    expect(XP_SOURCES).toEqual(['explore', 'challenge', 'weekly_challenge', 'journal']);
  });
});
