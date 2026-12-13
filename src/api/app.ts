import crypto from 'node:crypto';
import cookie from '@fastify/cookie';
import Fastify, { type FastifyInstance } from 'fastify';
import { loadConfig, type AppConfig } from './config/env.ts';
import { createDbClient, type DbClient } from './db/client.ts';
import { runMigrations } from './db/migrate.ts';
import { seedDatabase } from './db/seed.ts';
import { formatErrorResponse } from './middleware/error-handler.ts';
import { registerAssistantRoutes } from './routes/assistant.ts';
import { registerAuthRoutes } from './routes/auth.ts';
import { registerHealthRoutes } from './routes/health.ts';
import { registerOdometerRoutes } from './routes/odometer.ts';
import { registerPlanRoutes } from './routes/plans.ts';
import { registerReminderRoutes } from './routes/reminders.ts';
import { registerReportRoutes } from './routes/reports.ts';
import { registerServiceRoutes } from './routes/services.ts';
import { registerUploadRoutes } from './routes/uploads.ts';
import { registerVehicleRoutes } from './routes/vehicles.ts';

declare module 'fastify' {
  interface FastifyInstance {
    db: DbClient;
    appConfig: AppConfig;
  }
  interface FastifyRequest {
    startTimeMs?: number;
  }
}

export type BuildAppOptions = {
  db?: DbClient;
  config?: Partial<AppConfig>;
  logger?: boolean;
  autoMigrateAndSeed?: boolean;
};

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const baseConfig = loadConfig();
  const config: AppConfig = {
    ...baseConfig,
    ...(options.config ?? {}),
  };

  const ownsDb = !options.db;
  const db = options.db ?? createDbClient(config);

  const shouldAutoMigrateAndSeed =
    options.autoMigrateAndSeed ?? config.AUTO_MIGRATE_AND_SEED;

  if (shouldAutoMigrateAndSeed) {
    await runMigrations(db);
    await seedDatabase(db);
  }

  const app = Fastify({
    logger: false,
    bodyLimit: 10 * 1024 * 1024, // 10 MB for base64 receipt uploads
    genReqId: () => crypto.randomUUID(),
  });

  app.decorate('db', db);
  app.decorate('appConfig', config);

  await app.register(cookie);

  if (options.logger !== false) {
    app.addHook('onRequest', async (request) => {
      request.startTimeMs = Date.now();
    });

    app.addHook('onResponse', async (request, reply) => {
      const durationMs =
        request.startTimeMs !== undefined ? Date.now() - request.startTimeMs : 0;
      const logEntry = {
        level: 'info',
        requestId: request.id,
        userId: request.authUser?.id ?? null,
        method: request.method,
        path: request.url,
        statusCode: reply.statusCode,
        durationMs,
      };
      if (process.env.NODE_ENV !== 'test') {
        console.log(JSON.stringify(logEntry));
      }
    });
  }

  app.setErrorHandler((err, _request, reply) => {
    const formatted = formatErrorResponse(err);
    if (formatted.statusCode >= 500 && process.env.NODE_ENV !== 'test') {
      console.error(JSON.stringify({ level: 'error', err: String(err) }));
    }
    return reply.code(formatted.statusCode).send(formatted.body);
  });

  registerHealthRoutes(app, { db, config });
  registerAuthRoutes(app, { db, config });
  registerVehicleRoutes(app, { db, config });
  registerOdometerRoutes(app, { db, config });
  registerPlanRoutes(app, { db, config });
  registerServiceRoutes(app, { db, config });
  registerReminderRoutes(app, { db, config });
  registerReportRoutes(app, { db, config });
  registerAssistantRoutes(app, { db, config });
  registerUploadRoutes(app, { config });

  if (ownsDb) {
    app.addHook('onClose', async () => {
      await db.close();
    });
  }

  return app;
}
