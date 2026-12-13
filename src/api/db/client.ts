import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { Pool, type PoolClient } from 'pg';
import type { AppConfig } from '../config/env.ts';

export type QueryResult<T extends Record<string, unknown> = Record<string, unknown>> = {
  rows: T[];
  rowCount: number;
};

export type DbClient = {
  readonly driver: 'pglite' | 'postgres';
  query<T extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

function wrapPgliteRunner(
  runner: Pick<PGlite, 'query' | 'exec'>,
  inTransaction: boolean,
  closeFn: () => Promise<void>,
  txFn: <T>(fn: (tx: DbClient) => Promise<T>) => Promise<T>,
): DbClient {
  return {
    driver: 'pglite',
    async query<T extends Record<string, unknown> = Record<string, unknown>>(
      sql: string,
      params?: readonly unknown[],
    ): Promise<QueryResult<T>> {
      const res = await runner.query<T>(sql, params ? [...params] : undefined);
      return {
        rows: res.rows,
        rowCount: res.affectedRows ?? res.rows.length,
      };
    },
    async exec(sql: string): Promise<void> {
      await runner.exec(sql);
    },
    async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      if (inTransaction) {
        return fn(this);
      }
      return txFn(fn);
    },
    close: closeFn,
  };
}

function createPgliteClient(dataDir: string): DbClient {
  if (dataDir !== 'memory://') {
    const resolved = path.resolve(dataDir);
    fs.mkdirSync(resolved, { recursive: true });
    const pg = new PGlite(resolved);
    const client = wrapPgliteRunner(
      pg,
      false,
      () => pg.close(),
      async <T>(fn: (tx: DbClient) => Promise<T>): Promise<T> => {
        return pg.transaction(async (tx) => {
          const txClient = wrapPgliteRunner(
            tx,
            true,
            async () => {},
            async <U>(inner: (innerTx: DbClient) => Promise<U>) => inner(txClient),
          );
          return fn(txClient);
        });
      },
    );
    return client;
  }

  const pg = new PGlite('memory://');
  const client = wrapPgliteRunner(
    pg,
    false,
    () => pg.close(),
    async <T>(fn: (tx: DbClient) => Promise<T>): Promise<T> => {
      return pg.transaction(async (tx) => {
        const txClient = wrapPgliteRunner(
          tx,
          true,
          async () => {},
          async <U>(inner: (innerTx: DbClient) => Promise<U>) => inner(txClient),
        );
        return fn(txClient);
      });
    },
  );
  return client;
}

function wrapPgClient(pgClient: PoolClient): DbClient {
  const client: DbClient = {
    driver: 'postgres',
    async query<T extends Record<string, unknown> = Record<string, unknown>>(
      sql: string,
      params?: readonly unknown[],
    ): Promise<QueryResult<T>> {
      const res = await pgClient.query<T>(sql, params ? [...params] : undefined);
      return {
        rows: res.rows,
        rowCount: res.rowCount ?? res.rows.length,
      };
    },
    async exec(sql: string): Promise<void> {
      await pgClient.query(sql);
    },
    async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      return fn(client);
    },
    async close(): Promise<void> {
      // Transaction-scoped client is released by outer transaction wrapper.
    },
  };
  return client;
}

function createPostgresClient(databaseUrl: string): DbClient {
  const pool = new Pool({ connectionString: databaseUrl });
  return {
    driver: 'postgres',
    async query<T extends Record<string, unknown> = Record<string, unknown>>(
      sql: string,
      params?: readonly unknown[],
    ): Promise<QueryResult<T>> {
      const res = await pool.query<T>(sql, params ? [...params] : undefined);
      return {
        rows: res.rows,
        rowCount: res.rowCount ?? res.rows.length,
      };
    },
    async exec(sql: string): Promise<void> {
      await pool.query(sql);
    },
    async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      const pgClient = await pool.connect();
      try {
        await pgClient.query('BEGIN');
        const txClient = wrapPgClient(pgClient);
        const result = await fn(txClient);
        await pgClient.query('COMMIT');
        return result;
      } catch (err) {
        await pgClient.query('ROLLBACK');
        throw err;
      } finally {
        pgClient.release();
      }
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

export function createDbClient(config: Pick<AppConfig, 'DB_DRIVER' | 'PGLITE_DATA_DIR' | 'DATABASE_URL'>): DbClient {
  if (config.DB_DRIVER === 'postgres') {
    return createPostgresClient(config.DATABASE_URL);
  }
  return createPgliteClient(config.PGLITE_DATA_DIR);
}
