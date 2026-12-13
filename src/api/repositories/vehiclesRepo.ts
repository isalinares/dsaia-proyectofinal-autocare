import type { DbClient } from '../db/client.ts';
import { mapVehicleRow, type VehicleRow } from './mappers.ts';

export async function listVehiclesByUser(
  db: DbClient,
  userId: string,
): Promise<VehicleRow[]> {
  const res = await db.query(
    `SELECT id, user_id, alias, make, model, year, license_plate, vin, fuel_type,
            current_odometer_km, avg_km_per_day, created_at, updated_at
     FROM vehicles
     WHERE user_id = $1
     ORDER BY created_at ASC`,
    [userId],
  );
  return res.rows.map(mapVehicleRow);
}

export async function findVehicleById(
  db: DbClient,
  vehicleId: string,
  userId: string,
): Promise<VehicleRow | null> {
  const res = await db.query(
    `SELECT id, user_id, alias, make, model, year, license_plate, vin, fuel_type,
            current_odometer_km, avg_km_per_day, created_at, updated_at
     FROM vehicles
     WHERE id = $1 AND user_id = $2
     LIMIT 1`,
    [vehicleId, userId],
  );
  const row = res.rows[0];
  return row ? mapVehicleRow(row) : null;
}

export async function insertVehicle(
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
    avg_km_per_day?: number;
  },
): Promise<VehicleRow> {
  const res = await db.query(
    `INSERT INTO vehicles (
       user_id, alias, make, model, year, license_plate, vin, fuel_type,
       current_odometer_km, avg_km_per_day
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id, user_id, alias, make, model, year, license_plate, vin, fuel_type,
               current_odometer_km, avg_km_per_day, created_at, updated_at`,
    [
      userId,
      input.alias.trim(),
      input.make.trim(),
      input.model.trim(),
      input.year,
      input.license_plate ?? null,
      input.vin ?? null,
      input.fuel_type,
      input.current_odometer_km,
      input.avg_km_per_day ?? 35.0,
    ],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error('Failed to insert vehicle');
  }
  return mapVehicleRow(row);
}

export async function updateVehicleMetadata(
  db: DbClient,
  vehicleId: string,
  userId: string,
  patch: {
    alias?: string;
    make?: string;
    model?: string;
    year?: number;
    license_plate?: string | null;
    vin?: string | null;
    fuel_type?: VehicleRow['fuel_type'];
  },
): Promise<VehicleRow | null> {
  const existing = await findVehicleById(db, vehicleId, userId);
  if (!existing) {
    return null;
  }

  const res = await db.query(
    `UPDATE vehicles
     SET alias = $3,
         make = $4,
         model = $5,
         year = $6,
         license_plate = $7,
         vin = $8,
         fuel_type = $9,
         updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id, alias, make, model, year, license_plate, vin, fuel_type,
               current_odometer_km, avg_km_per_day, created_at, updated_at`,
    [
      vehicleId,
      userId,
      patch.alias !== undefined ? patch.alias.trim() : existing.alias,
      patch.make !== undefined ? patch.make.trim() : existing.make,
      patch.model !== undefined ? patch.model.trim() : existing.model,
      patch.year !== undefined ? patch.year : existing.year,
      patch.license_plate !== undefined ? patch.license_plate : existing.license_plate,
      patch.vin !== undefined ? patch.vin : existing.vin,
      patch.fuel_type !== undefined ? patch.fuel_type : existing.fuel_type,
    ],
  );
  const row = res.rows[0];
  return row ? mapVehicleRow(row) : null;
}

export async function updateVehicleOdometerStats(
  db: DbClient,
  vehicleId: string,
  userId: string,
  currentOdometerKm: number,
  avgKmPerDay: number,
): Promise<VehicleRow | null> {
  const res = await db.query(
    `UPDATE vehicles
     SET current_odometer_km = $3,
         avg_km_per_day = $4,
         updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id, alias, make, model, year, license_plate, vin, fuel_type,
               current_odometer_km, avg_km_per_day, created_at, updated_at`,
    [vehicleId, userId, currentOdometerKm, avgKmPerDay],
  );
  const row = res.rows[0];
  return row ? mapVehicleRow(row) : null;
}

export async function deleteVehicle(
  db: DbClient,
  vehicleId: string,
  userId: string,
): Promise<boolean> {
  const res = await db.query(
    `DELETE FROM vehicles WHERE id = $1 AND user_id = $2 RETURNING id`,
    [vehicleId, userId],
  );
  return res.rows.length > 0;
}
