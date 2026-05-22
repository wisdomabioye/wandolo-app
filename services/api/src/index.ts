import { buildServer } from './server.js';
import { closeConnections } from './db/client.js';

const PORT = Number(process.env.PORT ?? 4000);
const HOST = process.env.HOST ?? '0.0.0.0';

const server = buildServer();

server.listen({ port: PORT, host: HOST }).catch((err) => {
  server.log.fatal(err, 'server failed to start');
  process.exit(1);
});

let shuttingDown = false;
const shutdown = async (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  server.log.info({ signal }, 'shutting down');
  try {
    await server.close();
    await closeConnections();
  } catch (err) {
    server.log.error({ err }, 'error during shutdown');
  }
  process.exit(0);
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
