import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetEnvCache } from '../config/env.js';
import { logObservabilityStatus, observabilityStatus } from './index.js';

afterEach(() => {
  vi.unstubAllEnvs();
  resetEnvCache();
});

describe('observabilityStatus', () => {
  it('is all-off when neither DSN nor key is set', () => {
    vi.stubEnv('SENTRY_DSN', '');
    vi.stubEnv('POSTHOG_KEY', '');
    resetEnvCache();
    expect(observabilityStatus()).toEqual({ errorReporting: false, analytics: false });
  });

  it('reflects SENTRY_DSN and POSTHOG_KEY presence', () => {
    vi.stubEnv('SENTRY_DSN', 'https://abc@o1.ingest.sentry.io/1');
    vi.stubEnv('POSTHOG_KEY', 'phc_123');
    resetEnvCache();
    expect(observabilityStatus()).toEqual({ errorReporting: true, analytics: true });
  });
});

describe('logObservabilityStatus', () => {
  it('logs the configured state line', () => {
    vi.stubEnv('SENTRY_DSN', 'https://abc@o1.ingest.sentry.io/1');
    vi.stubEnv('POSTHOG_KEY', '');
    resetEnvCache();
    const info = vi.fn();
    logObservabilityStatus({ info });
    expect(info).toHaveBeenCalledTimes(1);
    const [obj, msg] = info.mock.calls[0]!;
    expect(obj).toEqual({ errorReporting: true, analytics: false });
    expect(msg).toContain('error-reporting=on');
    expect(msg).toContain('analytics=off');
  });
});
