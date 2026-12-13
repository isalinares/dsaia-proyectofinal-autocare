import type { AppConfig } from '../config/env.ts';
import type { DbClient } from '../db/client.ts';
import { toUtcDateString } from '../domain/dates.ts';
import { DomainError } from '../domain/errors.ts';
import {
  STANDARD_DEFAULT_PLANS,
  calculateAvgKmPerDay,
  calculateHealthScorePct,
  computeCompletedPlanUpdate,
  evaluatePlan,
  resolvePlanSchedule,
  validateMonotonicOdometer,
  type EvaluatedPlan,
  type PlanCategory,
  type TriggerType,
} from '../domain/preventive.ts';
import type {
  OdometerReadingRow,
  ServiceExpenseRow,
  VehicleRow,
} from '../repositories/mappers.ts';
import {
  insertOdometerReading,
  listOdometerReadings,
} from '../repositories/odometerRepo.ts';
import {
  findPlanById,
  insertPlan,
  listPlansByUser,
  listPlansByVehicle,
  updatePlanAfterCompletion,
  updatePlanStatus,
} from '../repositories/plansRepo.ts';
import { insertServiceExpense } from '../repositories/servicesRepo.ts';
import {
  findVehicleById,
  insertVehicle,
  listVehiclesByUser,
  updateVehicleOdometerStats,
} from '../repositories/vehiclesRepo.ts';
import { saveReceiptFile } from './storage.ts';

export type EnrichedVehicle = VehicleRow & {
  health_score_pct: number;
  summary: {
    ok: number;
    due_soon: number;
    overdue: number;
  };
  plans: EvaluatedPlan[];
};

export function enrichVehicleWithEvaluatedPlans(
  vehicle: VehicleRow,
  rawPlans: Parameters<typeof evaluatePlan>[0][],
  now: Date = new Date(),
): EnrichedVehicle {
  const evaluatedPlans = rawPlans.map((p) =>
    evaluatePlan(p, vehicle.current_odometer_km, vehicle.avg_km_per_day, now),
  );
  const active = evaluatedPlans.filter((p) => p.is_active);
  const ok = active.filter((p) => p.status === 'OK').length;
  const dueSoon = active.filter((p) => p.status === 'DUE_SOON').length;
  const overdue = active.filter((p) => p.status === 'OVERDUE').length;

  return {
    ...vehicle,
    health_score_pct: calculateHealthScorePct(active),
    summary: {
      ok,
      due_soon: dueSoon,
      overdue,
    },
    plans: evaluatedPlans,
  };
}

export async function listEnrichedVehicles(
  db: DbClient,
  userId: string,
  now: Date = new Date(),
): Promise<EnrichedVehicle[]> {
  const [vehicles, allPlans] = await Promise.all([
    listVehiclesByUser(db, userId),
    listPlansByUser(db, userId),
  ]);

  const plansByVehicle = new Map<string, typeof allPlans>();
  for (const plan of allPlans) {
    const bucket = plansByVehicle.get(plan.vehicle_id) ?? [];
    bucket.push(plan);
    plansByVehicle.set(plan.vehicle_id, bucket);
  }

  return vehicles.map((v) =>
    enrichVehicleWithEvaluatedPlans(v, plansByVehicle.get(v.id) ?? [], now),
  );
}

export async function getVehicleDetail(
  db: DbClient,
  vehicleId: string,
  userId: string,
  now: Date = new Date(),
): Promise<{
  vehicle: EnrichedVehicle;
  plans: EvaluatedPlan[];
  recent_readings: OdometerReadingRow[];
}> {
  const vehicle = await findVehicleById(db, vehicleId, userId);
  if (!vehicle) {
    throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
  }

  const [rawPlans, recentReadings] = await Promise.all([
    listPlansByVehicle(db, vehicle.id, userId),
    listOdometerReadings(db, vehicle.id, userId, 20),
  ]);

  const enriched = enrichVehicleWithEvaluatedPlans(vehicle, rawPlans, now);
  return {
    vehicle: enriched,
    plans: enriched.plans,
    recent_readings: recentReadings,
  };
}

export async function createVehicleWithDefaults(
  db: DbClient,
  userId: string,
  input: {
    alias: string;
    make: string;
    model: string;
    year: number;
    license_plate?: string | null;
    vin?: string | null;
    fuel_type: VehicleRow['fuel_type'];
    current_odometer_km: number;
    seed_default_plans: boolean;
  },
  now: Date = new Date(),
): Promise<{ vehicle: EnrichedVehicle; plans: EvaluatedPlan[] }> {
  return db.transaction(async (tx) => {
    const vehicle = await insertVehicle(tx, userId, {
      alias: input.alias,
      make: input.make,
      model: input.model,
      year: input.year,
      license_plate: input.license_plate ?? null,
      vin: input.vin ?? null,
      fuel_type: input.fuel_type,
      current_odometer_km: input.current_odometer_km,
      avg_km_per_day: 35.0,
    });

    if (input.current_odometer_km > 0) {
      await insertOdometerReading(tx, {
        vehicle_id: vehicle.id,
        user_id: userId,
        reading_km: input.current_odometer_km,
        recorded_at: now.toISOString(),
        is_correction: false,
        source: 'initial',
      });
    }

    const createdPlans: EvaluatedPlan[] = [];
    if (input.seed_default_plans) {
      for (const tpl of STANDARD_DEFAULT_PLANS) {
        const schedule = resolvePlanSchedule(
          {
            trigger_type: tpl.trigger_type,
            interval_km: tpl.interval_km,
            interval_months: tpl.interval_months,
          },
          vehicle.current_odometer_km,
          now,
        );
        const inserted = await insertPlan(tx, {
          vehicle_id: vehicle.id,
          user_id: userId,
          service_type: tpl.service_type,
          title: tpl.title,
          category: tpl.category,
          trigger_type: tpl.trigger_type,
          interval_km: tpl.interval_km,
          interval_months: tpl.interval_months,
          last_service_km: schedule.last_service_km,
          last_service_date: schedule.last_service_date,
          next_due_km: schedule.next_due_km,
          next_due_date: schedule.next_due_date,
          warning_km_before: tpl.warning_km_before,
          warning_days_before: tpl.warning_days_before,
          status: 'OK',
          is_active: true,
        });
        const evaluated = evaluatePlan(
          inserted,
          vehicle.current_odometer_km,
          vehicle.avg_km_per_day,
          now,
        );
        if (evaluated.status !== inserted.status) {
          await updatePlanStatus(tx, inserted.id, userId, evaluated.status);
        }
        createdPlans.push(evaluated);
      }
    }

    const enriched = enrichVehicleWithEvaluatedPlans(vehicle, createdPlans, now);
    return {
      vehicle: enriched,
      plans: enriched.plans,
    };
  });
}

export async function recordOdometerReading(
  db: DbClient,
  vehicleId: string,
  userId: string,
  input: {
    reading_km: number;
    recorded_at?: string;
    is_correction?: boolean;
    correction_reason?: string | null;
    source?: OdometerReadingRow['source'];
  },
  now: Date = new Date(),
): Promise<{
  reading: OdometerReadingRow;
  vehicle: VehicleRow;
  plans: EvaluatedPlan[];
}> {
  return db.transaction(async (tx) => {
    const vehicle = await findVehicleById(tx, vehicleId, userId);
    if (!vehicle) {
      throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
    }

    validateMonotonicOdometer({
      currentKm: vehicle.current_odometer_km,
      newKm: input.reading_km,
      isCorrection: input.is_correction ?? false,
      correctionReason: input.correction_reason,
    });

    const reading = await insertOdometerReading(tx, {
      vehicle_id: vehicle.id,
      user_id: userId,
      reading_km: input.reading_km,
      recorded_at: input.recorded_at ?? now.toISOString(),
      is_correction: input.is_correction ?? false,
      correction_reason: input.correction_reason ?? null,
      source: input.source ?? 'manual',
    });

    const allReadings = await listOdometerReadings(tx, vehicle.id, userId, 100);
    const avgKmPerDay = calculateAvgKmPerDay(allReadings);

    const updatedVehicle = await updateVehicleOdometerStats(
      tx,
      vehicle.id,
      userId,
      input.reading_km,
      avgKmPerDay,
    );
    if (!updatedVehicle) {
      throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
    }

    const rawPlans = await listPlansByVehicle(tx, vehicle.id, userId);
    const evaluatedPlans: EvaluatedPlan[] = [];
    for (const plan of rawPlans) {
      const evaluated = evaluatePlan(
        plan,
        updatedVehicle.current_odometer_km,
        updatedVehicle.avg_km_per_day,
        now,
      );
      if (plan.status !== evaluated.status) {
        await updatePlanStatus(tx, plan.id, userId, evaluated.status);
      }
      evaluatedPlans.push(evaluated);
    }

    return {
      reading,
      vehicle: updatedVehicle,
      plans: evaluatedPlans,
    };
  });
}

export async function createCustomPlan(
  db: DbClient,
  vehicleId: string,
  userId: string,
  input: {
    service_type: string;
    title: string;
    category: PlanCategory;
    trigger_type: TriggerType;
    interval_km?: number | null;
    interval_months?: number | null;
    last_service_km?: number | null;
    last_service_date?: string | null;
    next_due_km?: number | null;
    next_due_date?: string | null;
    warning_km_before: number;
    warning_days_before: number;
    notes?: string | null;
  },
  now: Date = new Date(),
): Promise<EvaluatedPlan> {
  const vehicle = await findVehicleById(db, vehicleId, userId);
  if (!vehicle) {
    throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
  }

  const schedule = resolvePlanSchedule(input, vehicle.current_odometer_km, now);
  const inserted = await insertPlan(db, {
    vehicle_id: vehicle.id,
    user_id: userId,
    service_type: input.service_type,
    title: input.title,
    category: input.category,
    trigger_type: input.trigger_type,
    interval_km: input.interval_km ?? null,
    interval_months: input.interval_months ?? null,
    last_service_km: schedule.last_service_km,
    last_service_date: schedule.last_service_date,
    next_due_km: schedule.next_due_km,
    next_due_date: schedule.next_due_date,
    warning_km_before: input.warning_km_before,
    warning_days_before: input.warning_days_before,
    status: 'OK',
    is_active: true,
    notes: input.notes ?? null,
  });

  const evaluated = evaluatePlan(
    inserted,
    vehicle.current_odometer_km,
    vehicle.avg_km_per_day,
    now,
  );
  if (evaluated.status !== inserted.status) {
    await updatePlanStatus(db, inserted.id, userId, evaluated.status);
  }
  return evaluated;
}

export async function completeMaintenancePlan(
  db: DbClient,
  vehicleId: string,
  planId: string,
  userId: string,
  input: {
    performed_at?: string;
    odometer_km: number;
    cost_amount: number;
    currency: string;
    provider_name?: string | null;
    receipt_url?: string | null;
    receipt_filename?: string | null;
    notes?: string | null;
  },
  now: Date = new Date(),
): Promise<{
  plan: EvaluatedPlan;
  service: ServiceExpenseRow;
  vehicle: VehicleRow;
}> {
  return db.transaction(async (tx) => {
    const vehicle = await findVehicleById(tx, vehicleId, userId);
    if (!vehicle) {
      throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
    }
    const plan = await findPlanById(tx, planId, vehicleId, userId);
    if (!plan) {
      throw new DomainError('NOT_FOUND', 'Plan de mantenimiento no encontrado.', 404);
    }

    let activeVehicle = vehicle;
    if (input.odometer_km > vehicle.current_odometer_km) {
      await insertOdometerReading(tx, {
        vehicle_id: vehicle.id,
        user_id: userId,
        reading_km: input.odometer_km,
        recorded_at: now.toISOString(),
        is_correction: false,
        source: 'service',
      });
      const allReadings = await listOdometerReadings(tx, vehicle.id, userId, 100);
      const avgKm = calculateAvgKmPerDay(allReadings);
      const updated = await updateVehicleOdometerStats(
        tx,
        vehicle.id,
        userId,
        input.odometer_km,
        avgKm,
      );
      if (updated) {
        activeVehicle = updated;
      }
    }

    const performedAt = input.performed_at
      ? toUtcDateString(input.performed_at)
      : toUtcDateString(now);

    const completionUpdate = computeCompletedPlanUpdate(
      plan,
      { performed_at: performedAt, odometer_km: input.odometer_km },
      activeVehicle.avg_km_per_day,
      now,
    );

    const service = await insertServiceExpense(tx, {
      vehicle_id: vehicle.id,
      user_id: userId,
      plan_id: plan.id,
      category: plan.category,
      title: plan.title,
      performed_at: performedAt,
      odometer_km: input.odometer_km,
      cost_amount: input.cost_amount,
      currency: input.currency,
      provider_name: input.provider_name ?? null,
      receipt_url: input.receipt_url ?? null,
      receipt_filename: input.receipt_filename ?? null,
      notes: input.notes ?? null,
      was_on_time: completionUpdate.was_on_time,
    });

    const updatedPlanRow = await updatePlanAfterCompletion(tx, plan.id, userId, {
      last_service_km: completionUpdate.last_service_km,
      last_service_date: completionUpdate.last_service_date,
      next_due_km: completionUpdate.next_due_km,
      next_due_date: completionUpdate.next_due_date,
      status: completionUpdate.status,
    });

    // Also refresh sibling plans if odometer increased
    if (activeVehicle.current_odometer_km > vehicle.current_odometer_km) {
      const allPlans = await listPlansByVehicle(tx, vehicle.id, userId);
      for (const sibling of allPlans) {
        if (sibling.id === updatedPlanRow.id) continue;
        const ev = evaluatePlan(
          sibling,
          activeVehicle.current_odometer_km,
          activeVehicle.avg_km_per_day,
          now,
        );
        if (ev.status !== sibling.status) {
          await updatePlanStatus(tx, sibling.id, userId, ev.status);
        }
      }
    }

    const evaluatedPlan = evaluatePlan(
      updatedPlanRow,
      activeVehicle.current_odometer_km,
      activeVehicle.avg_km_per_day,
      now,
    );

    return {
      plan: evaluatedPlan,
      service,
      vehicle: activeVehicle,
    };
  });
}

export async function createServiceExpense(
  db: DbClient,
  config: Pick<AppConfig, 'STORAGE_DRIVER' | 'LOCAL_UPLOAD_DIR'>,
  vehicleId: string,
  userId: string,
  input: {
    plan_id?: string | null;
    category: string;
    title: string;
    performed_at: string;
    odometer_km: number;
    cost_amount: number;
    currency: string;
    provider_name?: string | null;
    receipt_data_base64?: string | null;
    receipt_filename?: string | null;
    receipt_url?: string | null;
    notes?: string | null;
  },
  now: Date = new Date(),
): Promise<ServiceExpenseRow> {
  const vehicle = await findVehicleById(db, vehicleId, userId);
  if (!vehicle) {
    throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
  }

  if (input.plan_id) {
    const plan = await findPlanById(db, input.plan_id, vehicleId, userId);
    if (!plan) {
      throw new DomainError('NOT_FOUND', 'Plan de mantenimiento no encontrado.', 404);
    }
  }

  let receiptUrl = input.receipt_url ?? null;
  let receiptFilename = input.receipt_filename ?? null;

  if (input.receipt_data_base64) {
    const saved = await saveReceiptFile(
      config,
      userId,
      input.receipt_filename ?? 'comprobante.bin',
      input.receipt_data_base64,
    );
    receiptUrl = saved.receipt_url;
    receiptFilename = saved.receipt_filename;
  }

  return db.transaction(async (tx) => {
    if (input.odometer_km > vehicle.current_odometer_km) {
      await insertOdometerReading(tx, {
        vehicle_id: vehicle.id,
        user_id: userId,
        reading_km: input.odometer_km,
        recorded_at: now.toISOString(),
        is_correction: false,
        source: 'service',
      });
      const allReadings = await listOdometerReadings(tx, vehicle.id, userId, 100);
      const avgKm = calculateAvgKmPerDay(allReadings);
      await updateVehicleOdometerStats(tx, vehicle.id, userId, input.odometer_km, avgKm);
    }

    return insertServiceExpense(tx, {
      vehicle_id: vehicle.id,
      user_id: userId,
      plan_id: input.plan_id ?? null,
      category: input.category,
      title: input.title,
      performed_at: toUtcDateString(input.performed_at),
      odometer_km: input.odometer_km,
      cost_amount: input.cost_amount,
      currency: input.currency,
      provider_name: input.provider_name ?? null,
      receipt_url: receiptUrl,
      receipt_filename: receiptFilename,
      notes: input.notes ?? null,
      was_on_time: true,
    });
  });
}
