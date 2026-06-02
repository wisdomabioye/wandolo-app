import { buildServer } from './server.js';
import { closeConnections } from './db/client.js';
import { startLeagueScheduler, type LeagueScheduler } from './jobs/leagueScheduler.js';

const PORT = Number(process.env.PORT ?? 4000);
const HOST = process.env.HOST ?? '0.0.0.0';

const server = buildServer();

// In-process weekly league reset (self-scheduling + catch-up). Needs a DB, so
// skip when unconfigured (local/dev without DATABASE_URL won't log hourly errors).
let leagueScheduler: LeagueScheduler | undefined;

server
  .listen({ port: PORT, host: HOST })
  .then(() => {
    if (process.env.DATABASE_URL) {
      leagueScheduler = startLeagueScheduler(server.log);
    }
  })
  .catch((err) => {
    server.log.fatal(err, 'server failed to start');
    process.exit(1);
  });

let shuttingDown = false;
const shutdown = async (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  server.log.info({ signal }, 'shutting down');
  try {
    leagueScheduler?.stop();
    await server.close();
    await closeConnections();
  } catch (err) {
    server.log.error({ err }, 'error during shutdown');
  }
  process.exit(0);
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
