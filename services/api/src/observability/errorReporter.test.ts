import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type ErrorReporter,
  reportError,
  resetErrorReporter,
  setErrorReporter,
} from './errorReporter.js';

afterEach(() => resetErrorReporter());

describe('errorReporter', () => {
  it('is a no-op by default (reportError does not throw)', () => {
    expect(() => reportError(new Error('boom'), { requestId: 'r1' })).not.toThrow();
  });

  it('forwards errors + context to an installed reporter', () => {
    const captured: Array<{ error: unknown; ctx?: object }> = [];
    const reporter: ErrorReporter = {
      captureException: (error, ctx) => captured.push({ error, ctx }),
    };
    setErrorReporter(reporter);

    const err = new Error('kaboom');
    reportError(err, { requestId: 'abc', route: 'GET /x' });

    expect(captured).toHaveLength(1);
    expect(captured[0]!.error).toBe(err);
    expect(captured[0]!.ctx).toMatchObject({ requestId: 'abc', route: 'GET /x' });
  });

  it('setErrorReporter returns the previous reporter', () => {
    const a: ErrorReporter = { captureException: vi.fn() };
    const prev = setErrorReporter(a);
    expect(typeof prev.captureException).toBe('function');
    const restored = setErrorReporter(prev);
    expect(restored).toBe(a);
  });

  it('swallows a throwing reporter so the caller is unaffected', () => {
    setErrorReporter({
      captureException: () => {
        throw new Error('reporter is broken');
      },
    });
    expect(() => reportError(new Error('original'))).not.toThrow();
  });

  it('resetErrorReporter restores the no-op', () => {
    const spy = vi.fn();
    setErrorReporter({ captureException: spy });
    resetErrorReporter();
    reportError(new Error('x'));
    expect(spy).not.toHaveBeenCalled();
  });
});
