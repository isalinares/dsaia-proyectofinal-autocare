import { loadConfig } from './config/env.ts';
import { createDbClient } from './db/client.ts';
import { runMigrations } from './db/migrate.ts';
import { seedDatabase } from './db/seed.ts';

async function main(): Promise<void> {
  const config = loadConfig();
  const db = createDbClient(config);
  try {
    await runMigrations(db);
    const result = await seedDatabase(db);
    console.log(
      JSON.stringify({
        event: 'db_seed_complete',
        driver: db.driver,
        ...result,
      }),
    );
  } finally {
    await db.close();
  }
}

main().catch((err: unknown) => {
  console.error('Seed failed:', err);
  process.exitCode = 1;
});
