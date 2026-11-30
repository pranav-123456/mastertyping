import http from 'node:http';
import { Server } from 'socket.io';
import { createApp, isAllowedOrigin } from './app';
import { closeDb, initDb } from './db';
import { env } from './env';
import { attachRaceServer } from './realtime/race';

async function main() {
  await initDb();
  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: (origin, cb) => cb(null, isAllowedOrigin(origin)) },
    pingInterval: 20_000,
    pingTimeout: 25_000,
  });
  attachRaceServer(io);

  server.listen(env.PORT, () => {
    console.log(`[api] MasterTyping API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    console.log(`[api] allowed origins: ${env.CLIENT_ORIGINS.join(', ')}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[api] ${signal} received, shutting down…`);
    io.close();
    server.close();
    await closeDb().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[api] failed to start', err);
  process.exit(1);
});
