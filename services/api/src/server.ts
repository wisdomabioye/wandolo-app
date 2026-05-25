import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import sensible from '@fastify/sensible';
import { setCacheLogger } from './cache.js';
import { pingDb, pingRedis } from './db/client.js';
import errorHandler, { AppError } from './plugins/errorHandler.js';
import authenticatePlugin from './plugins/authenticate.js';
import rateLimitPlugin from './plugins/rateLimit.js';
import achievementsRoutes from './routes/achievements/index.js';
import authRoutes from './routes/auth/index.js';
import countriesRoutes from './routes/countries/index.js';
import progressRoutes from './routes/progress/index.js';
import dailyRoutes from './routes/daily/index.js';
import leaderboardRoutes from './routes/leaderboard/index.js';
import pathsRoutes from './routes/paths/index.js';
import usersRoutes from './routes/users/index.js';

const isDev = process.env.NODE_ENV !== 'production';

// Re-export AppError for any module that wants to throw it without reaching
// into plugins/. Kept here for backward compatibility with prior callers.
export { AppError };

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

  setCacheLogger((op, key, err) => {
    server.log.warn({ op, key, err }, 'cache operation failed');
  });

  server.register(errorHandler);
  server.register(authenticatePlugin);
  server.register(rateLimitPlugin);
  server.register(authRoutes);
  server.register(countriesRoutes);
  server.register(progressRoutes);
  server.register(dailyRoutes);
  server.register(usersRoutes);
  server.register(leaderboardRoutes);
  server.register(achievementsRoutes);
  server.register(pathsRoutes);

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
