// Pino logger options for the Fastify server (O-02). Extracted so the redact
// list is a single source of truth and unit-testable independent of boot.
//
// Dev: pretty-printed. Prod: structured JSON lines. Both redact secrets so a
// leaked log can't expose bearer tokens, cookies, or passwords.

import type { FastifyServerOptions } from 'fastify';

/**
 * Paths pino scrubs from every log line. `req.headers.*` cover the Fastify
 * request serializer; the `*.password` / `*.token` wildcards catch nested
 * bodies regardless of depth.
 */
export const LOG_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  '*.password',
  '*.token',
] as const;

/** Build the Fastify `logger` option for the given environment. */
export function buildLoggerOptions(isDev: boolean): FastifyServerOptions['logger'] {
  const redact = [...LOG_REDACT_PATHS];
  if (isDev) {
    return {
      level: 'info',
      redact,
      transport: {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'HH:MM:ss' },
      },
    };
  }
  return { level: 'info', redact };
}
