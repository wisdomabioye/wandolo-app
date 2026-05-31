// Error-envelope handler. Per `03-ARCH §10` + A-13.
//
// Single place where every thrown error becomes the `{ success: false, error }`
// response envelope. Routes that want to short-circuit with a typed code throw
// `new AppError(code, message, field?)`; everything else falls through to
// VALIDATION_ERROR (Fastify schema errors) or INTERNAL_ERROR.

import type { FastifyError, FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import {
  type ErrorBody,
  type ErrorCode,
  HTTP_STATUS_FOR_ERROR,
} from '@wandolo/shared';
import { reportError } from '../observability/errorReporter.js';

const isDev = process.env.NODE_ENV !== 'production';

/**
 * Throw from any route handler to short-circuit with an envelope response.
 * Status code is derived from `HTTP_STATUS_FOR_ERROR[code]`.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly field?: string;
  constructor(code: ErrorCode, message: string, field?: string) {
    super(message);
    this.code = code;
    this.field = field;
  }
}

/** Build the standard envelope body. Exported for tests. */
export function toEnvelope(code: ErrorCode, message: string, field?: string) {
  return {
    success: false as const,
    error: { code, message, ...(field ? { field } : {}) } satisfies ErrorBody,
  };
}

const errorHandler: FastifyPluginAsync = async (fastify) => {
  fastify.setErrorHandler<FastifyError | AppError | Error>((err, req, reply) => {
    // O-01 — any 5xx is forwarded to the error reporter (no-op until a Sentry
    // adapter is installed; never throws). Built once, used by both the
    // AppError-5xx and the unhandled paths.
    const context = { requestId: req.id, route: `${req.method} ${req.url}` };

    if (err instanceof AppError) {
      const status = HTTP_STATUS_FOR_ERROR[err.code];
      // A 5xx AppError (e.g. INTERNAL_ERROR) is a "should never happen" — report
      // it just like an unhandled throw. 4xx AppErrors are expected; don't.
      if (status >= 500) {
        req.log.error({ err }, 'unhandled (AppError 5xx)');
        reportError(err, context);
      }
      reply.status(status).send(toEnvelope(err.code, err.message, err.field));
      return;
    }
    const fastifyErr = err as FastifyError;
    if (fastifyErr.validation && fastifyErr.validation.length > 0) {
      const v = fastifyErr.validation[0]!;
      reply
        .status(HTTP_STATUS_FOR_ERROR.VALIDATION_ERROR)
        .send(
          toEnvelope('VALIDATION_ERROR', err.message, String(v.instancePath || v.schemaPath)),
        );
      return;
    }
    req.log.error({ err }, 'unhandled');
    reportError(err, context);
    reply
      .status(HTTP_STATUS_FOR_ERROR.INTERNAL_ERROR)
      .send(toEnvelope('INTERNAL_ERROR', isDev ? err.message : 'Something went wrong.'));
  });

  fastify.setNotFoundHandler((req, reply) => {
    reply
      .status(HTTP_STATUS_FOR_ERROR.NOT_FOUND)
      .send(toEnvelope('NOT_FOUND', `Route ${req.method} ${req.url} not found.`));
  });
};

export default fp(errorHandler, { name: 'error-handler' });
