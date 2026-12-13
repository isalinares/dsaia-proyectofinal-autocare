import type { DbClient } from '../db/client.ts';
import { mapNotificationRow, type NotificationRow } from './mappers.ts';

export async function insertNotificationDedup(
  db: DbClient,
  input: {
    user_id: string;
    vehicle_id: string;
    plan_id: string;
    channel: NotificationRow['channel'];
    severity: NotificationRow['severity'];
    dedup_key: string;
    title: string;
    message: string;
    delivery_status: NotificationRow['delivery_status'];
  },
): Promise<NotificationRow | null> {
  const res = await db.query(
    `INSERT INTO notifications_log (
       user_id, vehicle_id, plan_id, channel, severity, dedup_key,
       title, message, delivery_status
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (dedup_key) DO NOTHING
     RETURNING id, user_id, vehicle_id, plan_id, channel, severity, dedup_key,
               title, message, delivery_status, read_at, sent_at`,
    [
      input.user_id,
      input.vehicle_id,
      input.plan_id,
      input.channel,
      input.severity,
      input.dedup_key,
      input.title,
      input.message,
      input.delivery_status,
    ],
  );
  const row = res.rows[0];
  return row ? mapNotificationRow(row) : null;
}

export async function listNotificationsByUser(
  db: DbClient,
  userId: string,
  filters?: { vehicleId?: string; unreadOnly?: boolean },
): Promise<NotificationRow[]> {
  const conditions = ['user_id = $1'];
  const params: unknown[] = [userId];

  if (filters?.vehicleId) {
    params.push(filters.vehicleId);
    conditions.push(`vehicle_id = $${params.length}`);
  }
  if (filters?.unreadOnly) {
    conditions.push('read_at IS NULL');
  }

  const res = await db.query(
    `SELECT id, user_id, vehicle_id, plan_id, channel, severity, dedup_key,
            title, message, delivery_status, read_at, sent_at
     FROM notifications_log
     WHERE ${conditions.join(' AND ')}
     ORDER BY sent_at DESC`,
    params,
  );
  return res.rows.map(mapNotificationRow);
}

export async function countUnreadNotifications(
  db: DbClient,
  userId: string,
  vehicleId?: string,
): Promise<number> {
  const conditions = ['user_id = $1', 'read_at IS NULL'];
  const params: unknown[] = [userId];
  if (vehicleId) {
    params.push(vehicleId);
    conditions.push(`vehicle_id = $${params.length}`);
  }
  const res = await db.query<{ cnt: string | number }>(
    `SELECT COUNT(*)::int AS cnt FROM notifications_log WHERE ${conditions.join(' AND ')}`,
    params,
  );
  return Number(res.rows[0]?.cnt ?? 0);
}

export async function markNotificationRead(
  db: DbClient,
  notificationId: string,
  userId: string,
): Promise<NotificationRow | null> {
  const res = await db.query(
    `UPDATE notifications_log
     SET read_at = COALESCE(read_at, NOW())
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id, vehicle_id, plan_id, channel, severity, dedup_key,
               title, message, delivery_status, read_at, sent_at`,
    [notificationId, userId],
  );
  const row = res.rows[0];
  return row ? mapNotificationRow(row) : null;
}
