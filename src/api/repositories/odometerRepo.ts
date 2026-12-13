import type { DbClient } from '../db/client.ts';
import { mapOdometerRow, type OdometerReadingRow } from './mappers.ts';

export async function listOdometerReadings(
  db: DbClient,
  vehicleId: string,
  userId: string,
  limit = 100,
): Promise<OdometerReadingRow[]> {
  const res = await db.query(
    `SELECT id, vehicle_id, user_id, reading_km, recorded_at, is_correction,
            correction_reason, source, created_at
     FROM odometer_readings
     WHERE vehicle_id = $1 AND user_id = $2
     ORDER BY recorded_at DESC, created_at DESC
     LIMIT $3`,
    [vehicleId, userId, limit],
  );
  return res.rows.map(mapOdometerRow);
}

export async function listOdometerReadingsByUser(
  db: DbClient,
  userId: string,
  vehicleId?: string,
): Promise<OdometerReadingRow[]> {
  if (vehicleId) {
    return listOdometerReadings(db, vehicleId, userId, 1000);
  }
  const res = await db.query(
    `SELECT id, vehicle_id, user_id, reading_km, recorded_at, is_correction,
            correction_reason, source, created_at
     FROM odometer_readings
     WHERE user_id = $1
     ORDER BY recorded_at ASC`,
    [userId],
  );
  return res.rows.map(mapOdometerRow);
}

export async function insertOdometerReading(
  db: DbClient,
  input: {
    vehicle_id: string;
    user_id: string;
    reading_km: number;
    recorded_at?: string;
    is_correction?: boolean;
    correction_reason?: string | null;
    source?: OdometerReadingRow['source'];
  },
): Promise<OdometerReadingRow> {
  const res = await db.query(
    `INSERT INTO odometer_readings (
       vehicle_id, user_id, reading_km, recorded_at, is_correction, correction_reason, source
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, vehicle_id, user_id, reading_km, recorded_at, is_correction,
               correction_reason, source, created_at`,
    [
      input.vehicle_id,
      input.user_id,
      input.reading_km,
      input.recorded_at ?? new Date().toISOString(),
      input.is_correction ?? false,
      input.correction_reason ?? null,
      input.source ?? 'manual',
    ],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error('Failed to insert odometer reading');
  }
  return mapOdometerRow(row);
}
