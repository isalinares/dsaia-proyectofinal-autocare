import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppConfig } from '../config/env.ts';
import type { DbClient } from '../db/client.ts';
import { DomainError } from '../domain/errors.ts';
import { createAuthGuard } from '../middleware/auth-middleware.ts';
import { parseWithSchema } from '../middleware/error-handler.ts';
import { listOdometerReadings } from '../repositories/odometerRepo.ts';
import { findVehicleById } from '../repositories/vehiclesRepo.ts';
import { recordOdometerReading } from '../services/vehicles.ts';

const VehicleIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const PostOdometerBodySchema = z.object({
  reading_km: z.coerce.number().int().min(0).max(2_000_000),
  recorded_at: z.string().datetime({ offset: true }).or(z.string().datetime()).optional(),
  is_correction: z.boolean().default(false),
  correction_reason: z.string().trim().max(500).nullish(),
  source: z.enum(['manual', 'service', 'initial', 'mcp']).default('manual'),
});

export function registerOdometerRoutes(
  app: FastifyInstance,
  deps: { db: DbClient; config: AppConfig },
): void {
  const requireAuth = createAuthGuard(deps.config);

  app.get(
    '/api/v1/vehicles/:id/odometer',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(VehicleIdParamsSchema, request.params);
      const vehicle = await findVehicleById(deps.db, params.id, request.authUser!.id);
      if (!vehicle) {
        throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
      }
      const readings = await listOdometerReadings(
        deps.db,
        vehicle.id,
        request.authUser!.id,
      );
      return reply.code(200).send({
        vehicle_id: vehicle.id,
        current_odometer_km: vehicle.current_odometer_km,
        avg_km_per_day: vehicle.avg_km_per_day,
        readings,
      });
    },
  );

  app.post(
    '/api/v1/vehicles/:id/odometer',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(VehicleIdParamsSchema, request.params);
      const body = parseWithSchema(PostOdometerBodySchema, request.body);

      const result = await recordOdometerReading(
        deps.db,
        params.id,
        request.authUser!.id,
        {
          reading_km: body.reading_km,
          recorded_at: body.recorded_at,
          is_correction: body.is_correction,
          correction_reason: body.correction_reason ?? null,
          source: body.source,
        },
      );

      return reply.code(201).send(result);
    },
  );
}
