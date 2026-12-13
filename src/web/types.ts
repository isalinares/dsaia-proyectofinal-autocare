export type FuelType = 'gasoline' | 'diesel' | 'hybrid' | 'electric' | 'other';

export type PlanStatus = 'OK' | 'DUE_SOON' | 'OVERDUE';

export type TriggerType = 'mileage' | 'date' | 'both';

export type PlanCategory =
  | 'oil'
  | 'tires'
  | 'brakes'
  | 'filters'
  | 'battery'
  | 'insurance'
  | 'registration'
  | 'general';

export type ServiceCategory = PlanCategory | 'fuel' | 'repair';

export type OdometerSource = 'manual' | 'service' | 'initial' | 'mcp';

export type NotificationChannel = 'in_app' | 'email' | 'push' | 'whatsapp';

export interface User {
  id: string;
  email: string;
  full_name: string;
  preferred_unit: 'km';
  created_at: string;
}

export interface AuthResponse {
  user: User;
  csrfToken: string;
}

export interface VehicleSummary {
  ok: number;
  due_soon: number;
  overdue: number;
}

export interface Vehicle {
  id: string;
  user_id: string;
  alias: string;
  make: string;
  model: string;
  year: number;
  license_plate: string | null;
  vin: string | null;
  fuel_type: FuelType;
  current_odometer_km: number;
  avg_km_per_day: number;
  health_score_pct?: number;
  summary?: VehicleSummary;
  created_at: string;
  updated_at: string;
}

export interface OdometerReading {
  id: string;
  vehicle_id: string;
  reading_km: number;
  recorded_at: string;
  is_correction: boolean;
  correction_reason: string | null;
  source: OdometerSource;
}

export interface MaintenancePlan {
  id: string;
  vehicle_id: string;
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
  projected_due_date: string | null;
  remaining_km: number | null;
  remaining_days: number | null;
  warning_km_before: number;
  warning_days_before: number;
  status: PlanStatus;
  is_active: boolean;
  notes: string | null;
}

export interface ServiceRecord {
  id: string;
  vehicle_id: string;
  plan_id: string | null;
  category: ServiceCategory;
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
  created_at?: string;
}

export interface NotificationItem {
  id: string;
  vehicle_id: string;
  plan_id: string;
  channel: NotificationChannel;
  severity: 'DUE_SOON' | 'OVERDUE';
  dedup_key: string;
  title: string;
  message: string;
  delivery_status: 'pending' | 'sent' | 'simulated' | 'failed';
  read_at: string | null;
  sent_at: string;
}

export interface DashboardKpis {
  health_score_pct: number;
  total_spent: number;
  cost_per_km: number;
  compliance_rate_pct: number;
  active_plans_count: number;
  overdue_count: number;
  due_soon_count: number;
  ok_count: number;
}

export interface MonthlySpendPoint {
  month: string;
  amount: number;
  count: number;
}

export interface CategorySpendPoint {
  category: string;
  amount: number;
  count: number;
}

export interface DashboardReport {
  scope: {
    vehicleId: string | null;
    vehicle_count: number;
  };
  kpis: DashboardKpis;
  monthly_spend: MonthlySpendPoint[];
  spend_by_category: CategorySpendPoint[];
  upcoming_plans: MaintenancePlan[];
}

export interface EvaluateRemindersResponse {
  evaluated_plans: number;
  alerts_created: number;
  alerts_deduplicated: number;
  notifications: NotificationItem[];
}

export interface AssistantRecommendation {
  plan_id: string;
  title: string;
  status: PlanStatus;
  remaining_km: number | null;
  projected_due_date: string | null;
}

export interface AssistantAdviceResponse {
  blocked: boolean;
  safety_flags: string[];
  mode: string;
  answer: string;
  recommendations: AssistantRecommendation[];
}

export interface CreateVehiclePayload {
  alias: string;
  make: string;
  model: string;
  year: number;
  license_plate?: string;
  vin?: string;
  fuel_type?: FuelType;
  current_odometer_km?: number;
  seed_default_plans?: boolean;
}

export interface RecordOdometerPayload {
  reading_km: number;
  recorded_at?: string;
  is_correction?: boolean;
  correction_reason?: string;
  source?: OdometerSource;
}

export interface CreatePlanPayload {
  service_type: string;
  title: string;
  category: PlanCategory;
  trigger_type: TriggerType;
  interval_km?: number;
  interval_months?: number;
  last_service_km?: number;
  last_service_date?: string;
  next_due_km?: number;
  next_due_date?: string;
  warning_km_before?: number;
  warning_days_before?: number;
  notes?: string;
}

export interface CompletePlanPayload {
  performed_at?: string;
  odometer_km: number;
  cost_amount?: number;
  currency?: string;
  provider_name?: string;
  receipt_url?: string;
  receipt_filename?: string;
  notes?: string;
}

export interface CreateServicePayload {
  plan_id?: string;
  category: ServiceCategory;
  title: string;
  performed_at: string;
  odometer_km: number;
  cost_amount: number;
  currency?: string;
  provider_name?: string;
  receipt_data_base64?: string;
  receipt_filename?: string;
  receipt_url?: string;
  notes?: string;
}
