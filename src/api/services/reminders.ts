import type { AppConfig } from '../config/env.ts';
import type { DbClient } from '../db/client.ts';
import { DomainError } from '../domain/errors.ts';
import { buildDedupKey, evaluatePlan } from '../domain/preventive.ts';
import type { NotificationRow, VehicleRow } from '../repositories/mappers.ts';
import { insertNotificationDedup } from '../repositories/notificationsRepo.ts';
import { listPlansByUser, updatePlanStatus } from '../repositories/plansRepo.ts';
import { findVehicleById, listVehiclesByUser } from '../repositories/vehiclesRepo.ts';

export async function evaluateRemindersForUser(
  db: DbClient,
  config: Pick<AppConfig, 'NOTIFICATION_MODE'>,
  userId: string,
  options?: {
    vehicleId?: string;
    channel?: NotificationRow['channel'];
  },
  now: Date = new Date(),
): Promise<{
  evaluated_plans: number;
  alerts_created: number;
  alerts_deduplicated: number;
  notifications: NotificationRow[];
}> {
  const channel = options?.channel ?? 'in_app';
  const vehiclesMap = new Map<string, VehicleRow>();

  if (options?.vehicleId) {
    const vehicle = await findVehicleById(db, options.vehicleId, userId);
    if (!vehicle) {
      throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
    }
    vehiclesMap.set(vehicle.id, vehicle);
  } else {
    const vehicles = await listVehiclesByUser(db, userId);
    for (const v of vehicles) {
      vehiclesMap.set(v.id, v);
    }
  }

  const plans = await listPlansByUser(db, userId, options?.vehicleId);
  const activePlans = plans.filter((p) => p.is_active);

  let alertsCreated = 0;
  let alertsDeduplicated = 0;
  const createdNotifications: NotificationRow[] = [];

  const deliveryStatus: NotificationRow['delivery_status'] =
    config.NOTIFICATION_MODE === 'smtp' && channel === 'email' ? 'sent' : 'simulated';

  for (const plan of activePlans) {
    const vehicle = vehiclesMap.get(plan.vehicle_id);
    if (!vehicle) continue;

    const evaluated = evaluatePlan(
      plan,
      vehicle.current_odometer_km,
      vehicle.avg_km_per_day,
      now,
    );

    if (evaluated.status !== plan.status) {
      await updatePlanStatus(db, plan.id, userId, evaluated.status);
    }

    if (evaluated.status === 'OK') {
      continue;
    }

    const dedupKey = buildDedupKey(
      plan.id,
      evaluated.status,
      plan.next_due_km,
      plan.next_due_date,
    );

    const statusLabel = evaluated.status === 'OVERDUE' ? 'VENCIDO' : 'PRÓXIMO';
    const detailParts: string[] = [];
    if (evaluated.remaining_km !== null) {
      detailParts.push(
        evaluated.remaining_km <= 0
          ? `excedido por ${Math.abs(evaluated.remaining_km)} km`
          : `faltan ${evaluated.remaining_km} km`,
      );
    }
    if (evaluated.projected_due_date) {
      detailParts.push(`fecha estimada ${evaluated.projected_due_date}`);
    }

    const title = `[${statusLabel}] ${plan.title} — ${vehicle.alias}`;
    const message = `El mantenimiento "${plan.title}" de ${vehicle.alias} (${vehicle.make} ${vehicle.model}) está en estado ${evaluated.status} (${detailParts.join(', ')}).`;

    const inserted = await insertNotificationDedup(db, {
      user_id: userId,
      vehicle_id: vehicle.id,
      plan_id: plan.id,
      channel,
      severity: evaluated.status,
      dedup_key: dedupKey,
      title,
      message,
      delivery_status: deliveryStatus,
    });

    if (inserted) {
      alertsCreated += 1;
      createdNotifications.push(inserted);
    } else {
      alertsDeduplicated += 1;
    }
  }

  return {
    evaluated_plans: activePlans.length,
    alerts_created: alertsCreated,
    alerts_deduplicated: alertsDeduplicated,
    notifications: createdNotifications,
  };
}
