import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppConfig } from '../config/env.ts';
import type { DbClient } from '../db/client.ts';
import { DomainError } from '../domain/errors.ts';
import { evaluatePlan } from '../domain/preventive.ts';
import { createAuthGuard } from '../middleware/auth-middleware.ts';
import { parseWithSchema } from '../middleware/error-handler.ts';
import { listPlansByVehicle } from '../repositories/plansRepo.ts';
import { findVehicleById } from '../repositories/vehiclesRepo.ts';
import { getPlanCalendarIcs } from '../services/ics.ts';
import { completeMaintenancePlan, createCustomPlan } from '../services/vehicles.ts';

const VehicleIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const PlanIdParamsSchema = z.object({
  id: z.string().uuid(),
  planId: z.string().uuid(),
});

const DateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Debe ser formato YYYY-MM-DD');

const CreatePlanBodySchema = z.object({
  service_type: z.string().trim().min(2).max(60),
  title: z.string().trim().min(2).max(120),
  category: z.enum([
    'oil',
    'tires',
    'brakes',
    'filters',
    'battery',
    'insurance',
    'registration',
    'general',
  ]),
  trigger_type: z.enum(['mileage', 'date', 'both']),
  interval_km: z.coerce.number().int().positive().nullish(),
  interval_months: z.coerce.number().int().positive().nullish(),
  last_service_km: z.coerce.number().int().min(0).nullish(),
  last_service_date: DateStringSchema.nullish(),
  next_due_km: z.coerce.number().int().min(0).nullish(),
  next_due_date: DateStringSchema.nullish(),
  warning_km_before: z.coerce.number().int().min(0).default(500),
  warning_days_before: z.coerce.number().int().min(0).default(15),
  notes: z.string().trim().max(500).nullish(),
});

const CompletePlanBodySchema = z.object({
  performed_at: DateStringSchema.optional(),
  odometer_km: z.coerce.number().int().min(0).max(2_000_000),
  cost_amount: z.coerce.number().min(0).default(0),
  currency: z.string().trim().min(1).max(10).default('USD'),
  provider_name: z.string().trim().max(120).nullish(),
  receipt_url: z.string().trim().max(500).nullish(),
  receipt_filename: z.string().trim().max(200).nullish(),
  notes: z.string().trim().max(500).nullish(),
});

export function registerPlanRoutes(
  app: FastifyInstance,
  deps: { db: DbClient; config: AppConfig },
): void {
  const requireAuth = createAuthGuard(deps.config);

  app.get(
    '/api/v1/vehicles/:id/plans',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(VehicleIdParamsSchema, request.params);
      const vehicle = await findVehicleById(deps.db, params.id, request.authUser!.id);
      if (!vehicle) {
        throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
      }

      const rawPlans = await listPlansByVehicle(deps.db, vehicle.id, request.authUser!.id);
      const plans = rawPlans.map((p) =>
        evaluatePlan(p, vehicle.current_odometer_km, vehicle.avg_km_per_day),
      );
      return reply.code(200).send({ plans });
    },
  );

  app.post(
    '/api/v1/vehicles/:id/plans',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(VehicleIdParamsSchema, request.params);
      const body = parseWithSchema(CreatePlanBodySchema, request.body);

      const plan = await createCustomPlan(deps.db, params.id, request.authUser!.id, {
        service_type: body.service_type,
        title: body.title,
        category: body.category,
        trigger_type: body.trigger_type,
        interval_km: body.interval_km ?? null,
        interval_months: body.interval_months ?? null,
        last_service_km: body.last_service_km ?? null,
        last_service_date: body.last_service_date ?? null,
        next_due_km: body.next_due_km ?? null,
        next_due_date: body.next_due_date ?? null,
        warning_km_before: body.warning_km_before,
        warning_days_before: body.warning_days_before,
        notes: body.notes ?? null,
      });

      return reply.code(201).send({ plan });
    },
  );

  app.post(
    '/api/v1/vehicles/:id/plans/:planId/complete',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(PlanIdParamsSchema, request.params);
      const body = parseWithSchema(CompletePlanBodySchema, request.body);

      const result = await completeMaintenancePlan(
        deps.db,
        params.id,
        params.planId,
        request.authUser!.id,
        {
          performed_at: body.performed_at,
          odometer_km: body.odometer_km,
          cost_amount: body.cost_amount,
          currency: body.currency,
          provider_name: body.provider_name ?? null,
          receipt_url: body.receipt_url ?? null,
          receipt_filename: body.receipt_filename ?? null,
          notes: body.notes ?? null,
        },
      );

      return reply.code(200).send(result);
    },
  );

  app.get(
    '/api/v1/vehicles/:id/plans/:planId/calendar.ics',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(PlanIdParamsSchema, request.params);
      const ics = await getPlanCalendarIcs(
        deps.db,
        params.id,
        params.planId,
        request.authUser!.id,
      );

      return reply
        .code(200)
        .header('Content-Type', 'text/calendar; charset=utf-8')
        .header('Content-Disposition', `attachment; filename="${ics.filename}"`)
        .send(ics.content);
    },
  );
}
