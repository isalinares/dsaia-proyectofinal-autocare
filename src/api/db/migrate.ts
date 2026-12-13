import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DbClient } from './client.ts';

const DEFAULT_MIGRATIONS_DIR = fileURLToPath(new URL('../../../db/migrations', import.meta.url));

export async function runMigrations(
  db: DbClient,
  migrationsDir: string = DEFAULT_MIGRATIONS_DIR,
): Promise<string[]> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const entries = await fs.readdir(migrationsDir, { withFileTypes: true });
  const sqlFiles = entries
    .filter((e) => e.isFile() && e.name.endsWith('.sql'))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));

  const appliedRes = await db.query<{ version: string }>('SELECT version FROM schema_migrations');
  const appliedSet = new Set(appliedRes.rows.map((r) => r.version));

  const newlyApplied: string[] = [];

  for (const filename of sqlFiles) {
    if (appliedSet.has(filename)) {
      continue;
    }
    const fullPath = path.join(migrationsDir, filename);
    const sql = await fs.readFile(fullPath, 'utf8');
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query(
        'INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING',
        [filename],
      );
    });
    newlyApplied.push(filename);
  }

  return newlyApplied;
}
