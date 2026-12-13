import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppConfig } from '../config/env.ts';
import type { DbClient } from '../db/client.ts';
import { DomainError } from '../domain/errors.ts';
import { createAuthGuard } from '../middleware/auth-middleware.ts';
import { parseWithSchema } from '../middleware/error-handler.ts';
import { deleteVehicle, updateVehicleMetadata } from '../repositories/vehiclesRepo.ts';
import {
  createVehicleWithDefaults,
  getVehicleDetail,
  listEnrichedVehicles,
} from '../services/vehicles.ts';

const VehicleIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const FuelTypeSchema = z.enum(['gasoline', 'diesel', 'hybrid', 'electric', 'other']);

const CreateVehicleBodySchema = z.object({
  alias: z.string().trim().min(1).max(80),
  make: z.string().trim().min(1).max(60),
  model: z.string().trim().min(1).max(60),
  year: z.coerce.number().int().min(1950).max(2100),
  license_plate: z.string().trim().max(20).nullish(),
  vin: z.string().trim().max(30).nullish(),
  fuel_type: FuelTypeSchema.default('gasoline'),
  current_odometer_km: z.coerce.number().int().min(0).max(2_000_000).default(0),
  seed_default_plans: z.boolean().optional(),
  createDefaultPlans: z.boolean().optional(),
});

const PatchVehicleBodySchema = z.object({
  alias: z.string().trim().min(1).max(80).optional(),
  make: z.string().trim().min(1).max(60).optional(),
  model: z.string().trim().min(1).max(60).optional(),
  year: z.coerce.number().int().min(1950).max(2100).optional(),
  license_plate: z.string().trim().max(20).nullish(),
  vin: z.string().trim().max(30).nullish(),
  fuel_type: FuelTypeSchema.optional(),
});

export function registerVehicleRoutes(
  app: FastifyInstance,
  deps: { db: DbClient; config: AppConfig },
): void {
  const requireAuth = createAuthGuard(deps.config);

  app.get(
    '/api/v1/vehicles',
    { preHandler: requireAuth },
    async (request, reply) => {
      const vehicles = await listEnrichedVehicles(deps.db, request.authUser!.id);
      return reply.code(200).send({ vehicles });
    },
  );

  app.post(
    '/api/v1/vehicles',
    { preHandler: requireAuth },
    async (request, reply) => {
      const body = parseWithSchema(CreateVehicleBodySchema, request.body);
      const seedDefaults =
        body.seed_default_plans ?? body.createDefaultPlans ?? true;

      const result = await createVehicleWithDefaults(deps.db, request.authUser!.id, {
        alias: body.alias,
        make: body.make,
        model: body.model,
        year: body.year,
        license_plate: body.license_plate ?? null,
        vin: body.vin ?? null,
        fuel_type: body.fuel_type,
        current_odometer_km: body.current_odometer_km,
        seed_default_plans: seedDefaults,
      });

      return reply.code(201).send(result);
    },
  );

  app.get(
    '/api/v1/vehicles/:id',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(VehicleIdParamsSchema, request.params);
      const detail = await getVehicleDetail(deps.db, params.id, request.authUser!.id);
      return reply.code(200).send(detail);
    },
  );

  app.patch(
    '/api/v1/vehicles/:id',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(VehicleIdParamsSchema, request.params);
      const body = parseWithSchema(PatchVehicleBodySchema, request.body);

      const updated = await updateVehicleMetadata(
        deps.db,
        params.id,
        request.authUser!.id,
        body,
      );
      if (!updated) {
        throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
      }
      return reply.code(200).send({ vehicle: updated });
    },
  );

  app.delete(
    '/api/v1/vehicles/:id',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(VehicleIdParamsSchema, request.params);
      const deleted = await deleteVehicle(deps.db, params.id, request.authUser!.id);
      if (!deleted) {
        throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
      }
      return reply.code(200).send({ deleted: true, id: params.id });
    },
  );
}
