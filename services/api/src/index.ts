import { buildServer } from './server';

const PORT = Number(process.env.PORT ?? 4000);
const HOST = process.env.HOST ?? '0.0.0.0';

const server = buildServer();

server.listen({ port: PORT, host: HOST }).catch((err) => {
  server.log.fatal(err, 'server failed to start');
  process.exit(1);
});

const shutdown = async (signal: string) => {
  server.log.info({ signal }, 'shutting down');
  await server.close();
  process.exit(0);
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
