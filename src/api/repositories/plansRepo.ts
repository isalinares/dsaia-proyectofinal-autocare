import type { DbClient } from '../db/client.ts';
import type {
  MaintenancePlanRecord,
  PlanCategory,
  PlanStatus,
  TriggerType,
} from '../domain/preventive.ts';
import { mapPlanRow } from './mappers.ts';

export async function listPlansByVehicle(
  db: DbClient,
  vehicleId: string,
  userId: string,
): Promise<MaintenancePlanRecord[]> {
  const res = await db.query(
    `SELECT id, vehicle_id, user_id, service_type, title, category, trigger_type,
            interval_km, interval_months, last_service_km, last_service_date,
            next_due_km, next_due_date, warning_km_before, warning_days_before,
            status, is_active, notes
     FROM maintenance_plans
     WHERE vehicle_id = $1 AND user_id = $2
     ORDER BY created_at ASC`,
    [vehicleId, userId],
  );
  return res.rows.map(mapPlanRow);
}

export async function listPlansByUser(
  db: DbClient,
  userId: string,
  vehicleId?: string,
): Promise<MaintenancePlanRecord[]> {
  if (vehicleId) {
    return listPlansByVehicle(db, vehicleId, userId);
  }
  const res = await db.query(
    `SELECT id, vehicle_id, user_id, service_type, title, category, trigger_type,
            interval_km, interval_months, last_service_km, last_service_date,
            next_due_km, next_due_date, warning_km_before, warning_days_before,
            status, is_active, notes
     FROM maintenance_plans
     WHERE user_id = $1
     ORDER BY created_at ASC`,
    [userId],
  );
  return res.rows.map(mapPlanRow);
}

export async function findPlanById(
  db: DbClient,
  planId: string,
  vehicleId: string,
  userId: string,
): Promise<MaintenancePlanRecord | null> {
  const res = await db.query(
    `SELECT id, vehicle_id, user_id, service_type, title, category, trigger_type,
            interval_km, interval_months, last_service_km, last_service_date,
            next_due_km, next_due_date, warning_km_before, warning_days_before,
            status, is_active, notes
     FROM maintenance_plans
     WHERE id = $1 AND vehicle_id = $2 AND user_id = $3
     LIMIT 1`,
    [planId, vehicleId, userId],
  );
  const row = res.rows[0];
  return row ? mapPlanRow(row) : null;
}

export async function insertPlan(
  db: DbClient,
  input: {
    vehicle_id: string;
    user_id: string;
    service_type: string;
    title: string;
    category: PlanCategory;
    trigger_type: TriggerType;
    interval_km: number | null;
    interval_months: number | null;
    last_service_km: number | null;
    last_service_date: string | null;
    next_due_km: number | null;
    next_due_date: string | null;
    warning_km_before: number;
    warning_days_before: number;
    status: PlanStatus;
    is_active?: boolean;
    notes?: string | null;
  },
): Promise<MaintenancePlanRecord> {
  const res = await db.query(
    `INSERT INTO maintenance_plans (
       vehicle_id, user_id, service_type, title, category, trigger_type,
       interval_km, interval_months, last_service_km, last_service_date,
       next_due_km, next_due_date, warning_km_before, warning_days_before,
       status, is_active, notes
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
     RETURNING id, vehicle_id, user_id, service_type, title, category, trigger_type,
               interval_km, interval_months, last_service_km, last_service_date,
               next_due_km, next_due_date, warning_km_before, warning_days_before,
               status, is_active, notes`,
    [
      input.vehicle_id,
      input.user_id,
      input.service_type,
      input.title.trim(),
      input.category,
      input.trigger_type,
      input.interval_km,
      input.interval_months,
      input.last_service_km,
      input.last_service_date,
      input.next_due_km,
      input.next_due_date,
      input.warning_km_before,
      input.warning_days_before,
      input.status,
      input.is_active ?? true,
      input.notes ?? null,
    ],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error('Failed to insert maintenance plan');
  }
  return mapPlanRow(row);
}

export async function updatePlanStatus(
  db: DbClient,
  planId: string,
  userId: string,
  status: PlanStatus,
): Promise<void> {
  await db.query(
    `UPDATE maintenance_plans
     SET status = $3, updated_at = NOW()
     WHERE id = $1 AND user_id = $2`,
    [planId, userId, status],
  );
}

export async function updatePlanAfterCompletion(
  db: DbClient,
  planId: string,
  userId: string,
  update: {
    last_service_km: number;
    last_service_date: string;
    next_due_km: number | null;
    next_due_date: string | null;
    status: PlanStatus;
  },
): Promise<MaintenancePlanRecord> {
  const res = await db.query(
    `UPDATE maintenance_plans
     SET last_service_km = $3,
         last_service_date = $4,
         next_due_km = $5,
         next_due_date = $6,
         status = $7,
         updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, vehicle_id, user_id, service_type, title, category, trigger_type,
               interval_km, interval_months, last_service_km, last_service_date,
               next_due_km, next_due_date, warning_km_before, warning_days_before,
               status, is_active, notes`,
    [
      planId,
      userId,
      update.last_service_km,
      update.last_service_date,
      update.next_due_km,
      update.next_due_date,
      update.status,
    ],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error('Failed to update completed maintenance plan');
  }
  return mapPlanRow(row);
}
