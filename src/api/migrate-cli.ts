import { loadConfig } from './config/env.ts';
import { createDbClient } from './db/client.ts';
import { runMigrations } from './db/migrate.ts';

async function main(): Promise<void> {
  const config = loadConfig();
  const db = createDbClient(config);
  try {
    const applied = await runMigrations(db);
    console.log(
      JSON.stringify({
        event: 'db_migrate_complete',
        driver: db.driver,
        applied,
      }),
    );
  } finally {
    await db.close();
  }
}

main().catch((err: unknown) => {
  console.error('Migration failed:', err);
  process.exitCode = 1;
});
