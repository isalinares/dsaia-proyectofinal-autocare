import { toUtcDateString } from '../domain/dates.ts';
import type {
  MaintenancePlanRecord,
  PlanCategory,
  PlanStatus,
  TriggerType,
} from '../domain/preventive.ts';

export type PublicUser = {
  id: string;
  email: string;
  full_name: string;
  preferred_unit: 'km';
  created_at: string;
};

export type UserWithHash = PublicUser & {
  password_hash: string;
};

export type VehicleRow = {
  id: string;
  user_id: string;
  alias: string;
  make: string;
  model: string;
  year: number;
  license_plate: string | null;
  vin: string | null;
  fuel_type: 'gasoline' | 'diesel' | 'hybrid' | 'electric' | 'other';
  current_odometer_km: number;
  avg_km_per_day: number;
  created_at: string;
  updated_at: string;
};

export type OdometerReadingRow = {
  id: string;
  vehicle_id: string;
  user_id: string;
  reading_km: number;
  recorded_at: string;
  is_correction: boolean;
  correction_reason: string | null;
  source: 'manual' | 'service' | 'initial' | 'mcp';
  created_at: string;
};

export type ServiceExpenseRow = {
  id: string;
  vehicle_id: string;
  user_id: string;
  plan_id: string | null;
  category: string;
  title: string;
  performed_at: string;
  odometer_km: number;
  cost_amount: number;
  currency: string;
  provider_name: string | null;
  receipt_url: string | null;
  receipt_filename: string | null;
  notes: string | null;
  was_on_time: boolean;
  created_at: string;
};

export type NotificationRow = {
  id: string;
  user_id: string;
  vehicle_id: string;
  plan_id: string;
  channel: 'in_app' | 'email' | 'push' | 'whatsapp';
  severity: 'DUE_SOON' | 'OVERDUE';
  dedup_key: string;
  title: string;
  message: string;
  delivery_status: 'pending' | 'sent' | 'simulated' | 'failed';
  read_at: string | null;
  sent_at: string;
};

export function toIsoTimestamp(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return new Date(String(value)).toISOString();
}

export function toNullableIsoTimestamp(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return toIsoTimestamp(value);
}

export function toNullableDateString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return toUtcDateString(value instanceof Date ? value : String(value));
}

export function mapPublicUser(row: Record<string, unknown>): PublicUser {
  return {
    id: String(row.id),
    email: String(row.email),
    full_name: String(row.full_name),
    preferred_unit: 'km',
    created_at: toIsoTimestamp(row.created_at),
  };
}

export function mapUserWithHash(row: Record<string, unknown>): UserWithHash {
  return {
    ...mapPublicUser(row),
    password_hash: String(row.password_hash),
  };
}

export function mapVehicleRow(row: Record<string, unknown>): VehicleRow {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    alias: String(row.alias),
    make: String(row.make),
    model: String(row.model),
    year: Number(row.year),
    license_plate: row.license_plate ? String(row.license_plate) : null,
    vin: row.vin ? String(row.vin) : null,
    fuel_type: String(row.fuel_type) as VehicleRow['fuel_type'],
    current_odometer_km: Number(row.current_odometer_km),
    avg_km_per_day: Number(row.avg_km_per_day),
    created_at: toIsoTimestamp(row.created_at),
    updated_at: toIsoTimestamp(row.updated_at),
  };
}

export function mapOdometerRow(row: Record<string, unknown>): OdometerReadingRow {
  return {
    id: String(row.id),
    vehicle_id: String(row.vehicle_id),
    user_id: String(row.user_id),
    reading_km: Number(row.reading_km),
    recorded_at: toIsoTimestamp(row.recorded_at),
    is_correction: Boolean(row.is_correction),
    correction_reason: row.correction_reason ? String(row.correction_reason) : null,
    source: String(row.source) as OdometerReadingRow['source'],
    created_at: toIsoTimestamp(row.created_at),
  };
}

export function mapPlanRow(row: Record<string, unknown>): MaintenancePlanRecord {
  return {
    id: String(row.id),
    vehicle_id: String(row.vehicle_id),
    user_id: String(row.user_id),
    service_type: String(row.service_type),
    title: String(row.title),
    category: String(row.category) as PlanCategory,
    trigger_type: String(row.trigger_type) as TriggerType,
    interval_km: row.interval_km !== null && row.interval_km !== undefined ? Number(row.interval_km) : null,
    interval_months:
      row.interval_months !== null && row.interval_months !== undefined
        ? Number(row.interval_months)
        : null,
    last_service_km:
      row.last_service_km !== null && row.last_service_km !== undefined
        ? Number(row.last_service_km)
        : null,
    last_service_date: toNullableDateString(row.last_service_date),
    next_due_km: row.next_due_km !== null && row.next_due_km !== undefined ? Number(row.next_due_km) : null,
    next_due_date: toNullableDateString(row.next_due_date),
    warning_km_before: Number(row.warning_km_before),
    warning_days_before: Number(row.warning_days_before),
    status: String(row.status) as PlanStatus,
    is_active: Boolean(row.is_active),
    notes: row.notes !== null && row.notes !== undefined ? String(row.notes) : null,
  };
}

export function mapServiceRow(row: Record<string, unknown>): ServiceExpenseRow {
  return {
    id: String(row.id),
    vehicle_id: String(row.vehicle_id),
    user_id: String(row.user_id),
    plan_id: row.plan_id ? String(row.plan_id) : null,
    category: String(row.category),
    title: String(row.title),
    performed_at: toUtcDateString(
      row.performed_at instanceof Date ? row.performed_at : String(row.performed_at),
    ),
    odometer_km: Number(row.odometer_km),
    cost_amount: Number(row.cost_amount),
    currency: String(row.currency),
    provider_name: row.provider_name ? String(row.provider_name) : null,
    receipt_url: row.receipt_url ? String(row.receipt_url) : null,
    receipt_filename: row.receipt_filename ? String(row.receipt_filename) : null,
    notes: row.notes ? String(row.notes) : null,
    was_on_time: Boolean(row.was_on_time),
    created_at: toIsoTimestamp(row.created_at),
  };
}

export function mapNotificationRow(row: Record<string, unknown>): NotificationRow {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    vehicle_id: String(row.vehicle_id),
    plan_id: String(row.plan_id),
    channel: String(row.channel) as NotificationRow['channel'],
    severity: String(row.severity) as NotificationRow['severity'],
    dedup_key: String(row.dedup_key),
    title: String(row.title),
    message: String(row.message),
    delivery_status: String(row.delivery_status) as NotificationRow['delivery_status'],
    read_at: toNullableIsoTimestamp(row.read_at),
    sent_at: toIsoTimestamp(row.sent_at),
  };
}
