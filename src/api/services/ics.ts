import type { DbClient } from '../db/client.ts';
import { toUtcDateString } from '../domain/dates.ts';
import { DomainError } from '../domain/errors.ts';
import { generatePlanIcs } from '../domain/ics.ts';
import { evaluatePlan } from '../domain/preventive.ts';
import { findPlanById } from '../repositories/plansRepo.ts';
import { findVehicleById } from '../repositories/vehiclesRepo.ts';

export async function getPlanCalendarIcs(
  db: DbClient,
  vehicleId: string,
  planId: string,
  userId: string,
  now: Date = new Date(),
): Promise<{ filename: string; content: string }> {
  const vehicle = await findVehicleById(db, vehicleId, userId);
  if (!vehicle) {
    throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
  }
  const plan = await findPlanById(db, planId, vehicleId, userId);
  if (!plan) {
    throw new DomainError('NOT_FOUND', 'Plan de mantenimiento no encontrado.', 404);
  }

  const evaluated = evaluatePlan(
    plan,
    vehicle.current_odometer_km,
    vehicle.avg_km_per_day,
    now,
  );

  const dueDate =
    evaluated.next_due_date ?? evaluated.projected_due_date ?? toUtcDateString(now);

  const content = generatePlanIcs({
    planId: plan.id,
    planTitle: plan.title,
    vehicleAlias: vehicle.alias,
    vehicleMake: vehicle.make,
    vehicleModel: vehicle.model,
    dueDate,
    nextDueKm: plan.next_due_km,
    status: evaluated.status,
    now,
  });

  return {
    filename: `autocare-plan-${plan.id}.ics`,
    content,
  };
}
