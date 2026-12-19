import { app } from './app.js';
import { closePool, getPool } from './config/db.js';
import { env } from './config/env.js';

async function start(): Promise<void> {
  await getPool();
  const server = app.listen(env.port, () => {
    console.log(`Server listening on port ${env.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error('Failed to start server', error);
  process.exit(1);
});
