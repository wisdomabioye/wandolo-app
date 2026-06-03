import { describe, expect, it, vi } from 'vitest';
import type { FastifyBaseLogger } from 'fastify';
import { ANTI_CHEAT_WINDOWS } from './antiCheat.js';
import { assertWithinRate } from './rateLimitGuard.js';

function makeLogger() {
  const warn = vi.fn();
  const child = vi.fn();
  const logger = { warn, child } as unknown as FastifyBaseLogger;
  child.mockReturnValue(logger);
  return { logger, warn, child };
}

const NOW = new Date('2026-06-03T12:00:00Z');
const secondsAgo = (s: number) => new Date(NOW.getTime() - s * 1000);

describe('assertWithinRate', () => {
  it('is a no-op when activity is under the threshold', () => {
    const { logger, warn } = makeLogger();
    expect(() =>
      assertWithinRate({
        logger,
        userId: 'u1',
        surface: 'challenge_submit',
        recent: [secondsAgo(5), secondsAgo(10)],
        window: ANTI_CHEAT_WINDOWS.challengeSubmit, // threshold 5
        now: NOW,
      }),
    ).not.toThrow();
    expect(warn).not.toHaveBeenCalled();
  });

  it('throws RATE_LIMITED + logs a forensic warning when the window is crossed', () => {
    const { logger, warn, child } = makeLogger();
    const recent = Array.from({ length: 5 }, (_, i) => secondsAgo(i * 2)); // 5 within 60s
    expect(() =>
      assertWithinRate({
        logger,
        userId: 'u1',
        surface: 'challenge_submit',
        recent,
        window: ANTI_CHEAT_WINDOWS.challengeSubmit,
        now: NOW,
      }),
    ).toThrowError(/too many/i);
    expect(child).toHaveBeenCalledWith({ service: 'anti-cheat' });
    expect(warn).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'anti_cheat_rate_exceeded', userId: 'u1', surface: 'challenge_submit' }),
      expect.any(String),
    );
  });

  it('ignores events outside the window', () => {
    const { logger } = makeLogger();
    const recent = Array.from({ length: 6 }, (_, i) => secondsAgo(120 + i)); // all > 60s ago
    expect(() =>
      assertWithinRate({
        logger,
        userId: 'u1',
        surface: 'challenge_submit',
        recent,
        window: ANTI_CHEAT_WINDOWS.challengeSubmit,
        now: NOW,
      }),
    ).not.toThrow();
  });
});
