import type { DbClient } from '../db/client.ts';
import { mapServiceRow, type ServiceExpenseRow } from './mappers.ts';

export async function listServicesByVehicle(
  db: DbClient,
  vehicleId: string,
  userId: string,
): Promise<ServiceExpenseRow[]> {
  const res = await db.query(
    `SELECT id, vehicle_id, user_id, plan_id, category, title, performed_at,
            odometer_km, cost_amount, currency, provider_name, receipt_url,
            receipt_filename, notes, was_on_time, created_at
     FROM services_and_expenses
     WHERE vehicle_id = $1 AND user_id = $2
     ORDER BY performed_at DESC, created_at DESC`,
    [vehicleId, userId],
  );
  return res.rows.map(mapServiceRow);
}

export async function listServicesByUser(
  db: DbClient,
  userId: string,
  vehicleId?: string,
): Promise<ServiceExpenseRow[]> {
  if (vehicleId) {
    return listServicesByVehicle(db, vehicleId, userId);
  }
  const res = await db.query(
    `SELECT id, vehicle_id, user_id, plan_id, category, title, performed_at,
            odometer_km, cost_amount, currency, provider_name, receipt_url,
            receipt_filename, notes, was_on_time, created_at
     FROM services_and_expenses
     WHERE user_id = $1
     ORDER BY performed_at DESC, created_at DESC`,
    [userId],
  );
  return res.rows.map(mapServiceRow);
}

export async function insertServiceExpense(
  db: DbClient,
  input: {
    vehicle_id: string;
    user_id: string;
    plan_id?: string | null;
    category: string;
    title: string;
    performed_at: string;
    odometer_km: number;
    cost_amount: number;
    currency?: string;
    provider_name?: string | null;
    receipt_url?: string | null;
    receipt_filename?: string | null;
    notes?: string | null;
    was_on_time?: boolean;
  },
): Promise<ServiceExpenseRow> {
  const res = await db.query(
    `INSERT INTO services_and_expenses (
       vehicle_id, user_id, plan_id, category, title, performed_at,
       odometer_km, cost_amount, currency, provider_name, receipt_url,
       receipt_filename, notes, was_on_time
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     RETURNING id, vehicle_id, user_id, plan_id, category, title, performed_at,
               odometer_km, cost_amount, currency, provider_name, receipt_url,
               receipt_filename, notes, was_on_time, created_at`,
    [
      input.vehicle_id,
      input.user_id,
      input.plan_id ?? null,
      input.category,
      input.title.trim(),
      input.performed_at,
      input.odometer_km,
      input.cost_amount,
      input.currency ?? 'USD',
      input.provider_name ?? null,
      input.receipt_url ?? null,
      input.receipt_filename ?? null,
      input.notes ?? null,
      input.was_on_time ?? true,
    ],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error('Failed to insert service/expense');
  }
  return mapServiceRow(row);
}
