import { describe, expect, it } from 'vitest';
import {
  evaluateTrigger,
  recordAsk,
  type AskHistory,
} from './trigger-controller';

describe('evaluateTrigger', () => {
  it('asks when no history exists', () => {
    expect(evaluateTrigger({ history: {}, kind: 'push' })).toBe(true);
  });

  it('does NOT re-ask after a granted answer', () => {
    const history: AskHistory = {
      push: { askedAt: 1000, result: 'granted' },
    };
    expect(evaluateTrigger({ history, kind: 'push' })).toBe(false);
  });

  it('does NOT re-ask after a denied answer (user must flip in Settings)', () => {
    const history: AskHistory = {
      push: { askedAt: 1000, result: 'denied' },
    };
    expect(evaluateTrigger({ history, kind: 'push' })).toBe(false);
  });

  it('does NOT re-ask after a blocked answer', () => {
    const history: AskHistory = {
      push: { askedAt: 1000, result: 'blocked' },
    };
    expect(evaluateTrigger({ history, kind: 'push' })).toBe(false);
  });

  it('DOES re-ask when prior result was undetermined (interrupted prompt)', () => {
    const history: AskHistory = {
      push: { askedAt: 1000, result: 'undetermined' },
    };
    expect(evaluateTrigger({ history, kind: 'push' })).toBe(true);
  });

  it('per-kind isolation: location history does not affect push decision', () => {
    const history: AskHistory = {
      location: { askedAt: 1000, result: 'denied' },
    };
    expect(evaluateTrigger({ history, kind: 'push' })).toBe(true);
  });
});

describe('recordAsk', () => {
  it('writes a fresh record when none existed', () => {
    const next = recordAsk({ now: 5000, history: {}, kind: 'push', result: 'granted' });
    expect(next.push).toEqual({ askedAt: 5000, result: 'granted' });
  });

  it('overwrites prior record for the same kind', () => {
    const next = recordAsk({
      now: 5000,
      history: { push: { askedAt: 100, result: 'undetermined' } },
      kind: 'push',
      result: 'denied',
    });
    expect(next.push).toEqual({ askedAt: 5000, result: 'denied' });
  });

  it('preserves records for other kinds', () => {
    const next = recordAsk({
      now: 5000,
      history: { location: { askedAt: 100, result: 'granted' } },
      kind: 'push',
      result: 'granted',
    });
    expect(next.location).toEqual({ askedAt: 100, result: 'granted' });
    expect(next.push).toEqual({ askedAt: 5000, result: 'granted' });
  });
});
