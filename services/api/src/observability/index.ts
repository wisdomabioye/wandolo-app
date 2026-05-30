// O-01/O-05 — observability configuration status, derived from env. Lets the
// server log (once at boot) whether error reporting + analytics are live,
// without importing any vendor SDK. The actual clients are wired via
// `setErrorReporter` (errors) and `setApiAnalyticsAdapter` (analytics).

import { getEnv } from '../config/env.js';

export { reportError, setErrorReporter, resetErrorReporter } from './errorReporter.js';
export type { ErrorReporter, ErrorContext } from './errorReporter.js';

export interface ObservabilityStatus {
  /** SENTRY_DSN present → error reporting can be activated. */
  errorReporting: boolean;
  /** POSTHOG_KEY present → analytics can be activated. */
  analytics: boolean;
}

export function observabilityStatus(): ObservabilityStatus {
  const env = getEnv();
  return {
    errorReporting: Boolean(env.SENTRY_DSN),
    analytics: Boolean(env.POSTHOG_KEY),
  };
}

/** Minimal logger shape we need (matches Fastify's `server.log`). */
export interface StatusLogger {
  info(obj: object, msg: string): void;
}

/** Log the configured-state line once at boot. */
export function logObservabilityStatus(log: StatusLogger): void {
  const status = observabilityStatus();
  log.info(
    status,
    `observability: error-reporting=${status.errorReporting ? 'on' : 'off'} ` +
      `analytics=${status.analytics ? 'on' : 'off'}`,
  );
}
