import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import sensible from '@fastify/sensible';
import {
  type ErrorBody,
  type ErrorCode,
  HTTP_STATUS_FOR_ERROR,
} from '@roamer/shared';
import { pingDb, pingRedis } from './db/client.js';

const isDev = process.env.NODE_ENV !== 'production';

// Fastify error → our envelope. Anything thrown from a handler is wrapped here.
// Routes can also throw `new AppError(code, message, field?)` to short-circuit
// with a known code.
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly field?: string;
  constructor(code: ErrorCode, message: string, field?: string) {
    super(message);
    this.code = code;
    this.field = field;
  }
}

const toEnvelope = (code: ErrorCode, message: string, field?: string) => ({
  success: false as const,
  error: { code, message, ...(field ? { field } : {}) } satisfies ErrorBody,
});

export function buildServer(): FastifyInstance {
  const server = Fastify({
    logger: isDev
      ? {
          level: 'info',
          transport: {
            target: 'pino-pretty',
            options: { colorize: true, translateTime: 'HH:MM:ss' },
          },
        }
      : { level: 'info' },
    disableRequestLogging: false,
    genReqId: () => crypto.randomUUID(),
  });

  server.register(sensible);

  server.register(cors, {
    // Dev: permissive. Tightened to allowlist in Q-02.
    origin: isDev ? true : (origin, cb) => cb(null, true),
    credentials: true,
  });

  // Single error handler — every thrown error becomes the envelope from A-13.
  server.setErrorHandler<FastifyError | AppError | Error>((err, req, reply) => {
    if (err instanceof AppError) {
      reply.status(HTTP_STATUS_FOR_ERROR[err.code]).send(toEnvelope(err.code, err.message, err.field));
      return;
    }
    // Fastify validation errors carry .validation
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
    // Fall-through: log + envelope as INTERNAL_ERROR.
    req.log.error({ err }, 'unhandled');
    reply
      .status(HTTP_STATUS_FOR_ERROR.INTERNAL_ERROR)
      .send(toEnvelope('INTERNAL_ERROR', isDev ? err.message : 'Something went wrong.'));
  });

  // 404 also wrapped in envelope.
  server.setNotFoundHandler((req, reply) => {
    reply
      .status(HTTP_STATUS_FOR_ERROR.NOT_FOUND)
      .send(toEnvelope('NOT_FOUND', `Route ${req.method} ${req.url} not found.`));
  });

  server.get('/health', async (req) => {
    const onErr = (component: 'db' | 'redis') => (err: unknown) =>
      req.log.warn({ component, err }, 'health ping failed');
    const [db, redis] = await Promise.all([pingDb(onErr('db')), pingRedis(onErr('redis'))]);
    const ok = db !== 'fail' && redis !== 'fail';
    return {
      success: true,
      data: {
        ok,
        version: process.env.npm_package_version ?? '0.0.0',
        uptimeSec: Math.round(process.uptime()),
        db,
        redis,
      },
    };
  });

  return server;
}
