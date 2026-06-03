import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import sensible from '@fastify/sensible';
import { corsAllowedOrigins } from './config/env.js';
import { buildLoggerOptions } from './config/logger.js';
import { logObservabilityStatus } from './observability/index.js';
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
import friendsRoutes from './routes/friends/index.js';
import leaderboardRoutes from './routes/leaderboard/index.js';
import leaguesRoutes from './routes/leagues/index.js';
import pathsRoutes from './routes/paths/index.js';
import pushRoutes from './routes/push/index.js';
import usersRoutes from './routes/users/index.js';
import weeklyChallengeRoutes from './routes/weekly-challenge/index.js';

const isDev = process.env.NODE_ENV !== 'production';

// Re-export AppError for any module that wants to throw it without reaching
// into plugins/. Kept here for backward compatibility with prior callers.
export { AppError };

export function buildServer(): FastifyInstance {
  const server = Fastify({
    logger: buildLoggerOptions(isDev),
    disableRequestLogging: false,
    genReqId: () => crypto.randomUUID(),
  });

  server.register(sensible);

  // Security headers (Q-02). Defaults are sound for a JSON API; CSP stays on
  // (its `default-src 'self'` is inert for API consumers but harmless).
  server.register(helmet);

  // CORS (Q-02). Dev is permissive for local tooling. In prod only the
  // first-party web/admin origins + any `CORS_ALLOWED_ORIGINS` extras are
  // allowed. Requests with no Origin (native mobile, curl, same-origin) are
  // always allowed — RN's fetch sends no Origin, so this never blocks the app.
  server.register(cors, {
    origin: isDev
      ? true
      : (origin, cb) => {
          if (!origin || corsAllowedOrigins().includes(origin)) {
            cb(null, true);
            return;
          }
          cb(null, false);
        },
    credentials: true,
  });

  setCacheLogger((op, key, err) => {
    server.log.warn({ op, key, err }, 'cache operation failed');
  });

  // O-01/O-05 — log whether error reporting + analytics are configured.
  logObservabilityStatus(server.log);

  server.register(errorHandler);
  server.register(authenticatePlugin);
  server.register(rateLimitPlugin);
  server.register(authRoutes);
  server.register(countriesRoutes);
  server.register(progressRoutes);
  server.register(dailyRoutes);
  server.register(usersRoutes);
  server.register(leaderboardRoutes);
  server.register(leaguesRoutes);
  server.register(achievementsRoutes);
  server.register(pathsRoutes);
  server.register(friendsRoutes);
  server.register(weeklyChallengeRoutes);
  server.register(pushRoutes);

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
