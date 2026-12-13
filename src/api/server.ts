import { loadConfig } from './config/env.ts';
import { runMigrations } from './db/migrate.ts';
import { buildApp } from './app.ts';

async function start(): Promise<void> {
  const config = loadConfig();
  const app = await buildApp({ config });

  // Ensure schema exists on startup when using PGlite/Postgres
  await runMigrations(app.db);

  await app.listen({
    port: config.PORT,
    host: config.HOST,
  });

  console.log(
    JSON.stringify({
      event: 'api_listening',
      host: config.HOST,
      port: config.PORT,
      dbDriver: app.db.driver,
    }),
  );

  const shutdown = async (signal: string) => {
    console.log(JSON.stringify({ event: 'api_shutdown', signal }));
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

start().catch((err: unknown) => {
  console.error('Failed to start API server:', err);
  process.exit(1);
});
