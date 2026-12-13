import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppConfig } from '../config/env.ts';
import type { DbClient } from '../db/client.ts';
import { DomainError } from '../domain/errors.ts';
import { createAuthGuard } from '../middleware/auth-middleware.ts';
import { parseWithSchema } from '../middleware/error-handler.ts';
import { listServicesByVehicle } from '../repositories/servicesRepo.ts';
import { findVehicleById } from '../repositories/vehiclesRepo.ts';
import { createServiceExpense } from '../services/vehicles.ts';

const VehicleIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const DateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Debe ser formato YYYY-MM-DD');

const CreateServiceBodySchema = z.object({
  plan_id: z.string().uuid().nullish(),
  category: z.enum([
    'oil',
    'tires',
    'brakes',
    'filters',
    'battery',
    'insurance',
    'registration',
    'fuel',
    'repair',
    'general',
  ]),
  title: z.string().trim().min(2).max(120),
  performed_at: DateStringSchema,
  odometer_km: z.coerce.number().int().min(0).max(2_000_000),
  cost_amount: z.coerce.number().min(0),
  currency: z.string().trim().min(1).max(10).default('USD'),
  provider_name: z.string().trim().max(120).nullish(),
  receipt_data_base64: z.string().nullish(),
  receiptDataBase64: z.string().nullish(),
  receipt_filename: z.string().trim().max(200).nullish(),
  receiptName: z.string().trim().max(200).nullish(),
  receipt_url: z.string().trim().max(500).nullish(),
  notes: z.string().trim().max(500).nullish(),
});

export function registerServiceRoutes(
  app: FastifyInstance,
  deps: { db: DbClient; config: AppConfig },
): void {
  const requireAuth = createAuthGuard(deps.config);

  app.get(
    '/api/v1/vehicles/:id/services',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(VehicleIdParamsSchema, request.params);
      const vehicle = await findVehicleById(deps.db, params.id, request.authUser!.id);
      if (!vehicle) {
        throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
      }

      const services = await listServicesByVehicle(
        deps.db,
        vehicle.id,
        request.authUser!.id,
      );
      return reply.code(200).send({ services });
    },
  );

  app.post(
    '/api/v1/vehicles/:id/services',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(VehicleIdParamsSchema, request.params);
      const body = parseWithSchema(CreateServiceBodySchema, request.body);

      const service = await createServiceExpense(
        deps.db,
        deps.config,
        params.id,
        request.authUser!.id,
        {
          plan_id: body.plan_id ?? null,
          category: body.category,
          title: body.title,
          performed_at: body.performed_at,
          odometer_km: body.odometer_km,
          cost_amount: body.cost_amount,
          currency: body.currency,
          provider_name: body.provider_name ?? null,
          receipt_data_base64: body.receipt_data_base64 ?? body.receiptDataBase64 ?? null,
          receipt_filename: body.receipt_filename ?? body.receiptName ?? null,
          receipt_url: body.receipt_url ?? null,
          notes: body.notes ?? null,
        },
      );

      return reply.code(201).send({ service });
    },
  );
}
