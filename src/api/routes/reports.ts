import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppConfig } from '../config/env.ts';
import type { DbClient } from '../db/client.ts';
import { createAuthGuard } from '../middleware/auth-middleware.ts';
import { parseWithSchema } from '../middleware/error-handler.ts';
import {
  generateCsvReport,
  generatePdfReport,
  getDashboardReport,
} from '../services/reports.ts';

const ReportQuerySchema = z.object({
  vehicleId: z.string().uuid().optional(),
});

export function registerReportRoutes(
  app: FastifyInstance,
  deps: { db: DbClient; config: AppConfig },
): void {
  const requireAuth = createAuthGuard(deps.config);

  app.get(
    '/api/v1/reports/dashboard',
    { preHandler: requireAuth },
    async (request, reply) => {
      const query = parseWithSchema(ReportQuerySchema, request.query ?? {});
      const report = await getDashboardReport(
        deps.db,
        request.authUser!.id,
        query.vehicleId,
      );
      return reply.code(200).send(report);
    },
  );

  app.get(
    '/api/v1/reports/export.csv',
    { preHandler: requireAuth },
    async (request, reply) => {
      const query = parseWithSchema(ReportQuerySchema, request.query ?? {});
      const csv = await generateCsvReport(
        deps.db,
        request.authUser!.id,
        query.vehicleId,
      );
      return reply
        .code(200)
        .header('Content-Type', 'text/csv; charset=utf-8')
        .header('Content-Disposition', 'attachment; filename="autocare-report.csv"')
        .send(csv);
    },
  );

  app.get(
    '/api/v1/reports/export.pdf',
    { preHandler: requireAuth },
    async (request, reply) => {
      const query = parseWithSchema(ReportQuerySchema, request.query ?? {});
      const pdfBuffer = await generatePdfReport(
        deps.db,
        request.authUser!.id,
        query.vehicleId,
      );
      return reply
        .code(200)
        .header('Content-Type', 'application/pdf')
        .header('Content-Disposition', 'attachment; filename="autocare-report.pdf"')
        .send(pdfBuffer);
    },
  );
}
