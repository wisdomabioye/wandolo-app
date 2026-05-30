// O-01 — error-reporting seam (Sentry-shaped). Mirrors the analytics-adapter
// pattern (O-05/O-06): a no-op default plus a swap point, so the real
// `@sentry/node` client is wired in one place once SENTRY_DSN + the SDK land —
// no Sentry import leaks into route code.
//
// `reportError` NEVER throws: a broken reporter must not take down the request
// path that called it.

export interface ErrorContext {
  /** Fastify request id, for correlating with the structured log line. */
  requestId?: string;
  /** `METHOD /path` of the failing request, when known. */
  route?: string;
  [key: string]: unknown;
}

export interface ErrorReporter {
  captureException(error: unknown, context?: ErrorContext): void;
}

const noopErrorReporter: ErrorReporter = {
  captureException() {
    /* disabled until an adapter is installed */
  },
};

let current: ErrorReporter = noopErrorReporter;

/** Install a reporter (e.g. a Sentry-backed adapter). Returns the previous one. */
export function setErrorReporter(reporter: ErrorReporter): ErrorReporter {
  const previous = current;
  current = reporter;
  return previous;
}

/** Restore the no-op reporter (tests + teardown). */
export function resetErrorReporter(): void {
  current = noopErrorReporter;
}

/** Report an unhandled error. Swallows reporter failures by design. */
export function reportError(error: unknown, context?: ErrorContext): void {
  try {
    current.captureException(error, context);
  } catch {
    /* never let observability break the caller */
  }
}
