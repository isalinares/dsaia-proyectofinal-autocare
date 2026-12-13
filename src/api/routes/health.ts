import type { FastifyInstance } from 'fastify';
import type { AppConfig } from '../config/env.ts';
import type { DbClient } from '../db/client.ts';

export function registerHealthRoutes(
  app: FastifyInstance,
  deps: { db: DbClient; config: AppConfig },
): void {
  app.get('/api/v1/health', async (_request, reply) => {
    let dbConnected = false;
    try {
      await deps.db.query('SELECT 1 AS ok');
      dbConnected = true;
    } catch {
      dbConnected = false;
    }

    return reply.code(200).send({
      status: 'ok',
      service: 'autocare-preventivo-api',
      dbDriver: deps.db.driver,
      dbConnected,
      notificationMode: deps.config.NOTIFICATION_MODE,
      timestamp: new Date().toISOString(),
    });
  });
}
