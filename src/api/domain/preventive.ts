import { addDaysUtc, addMonthsUtc, diffDaysUtc, toUtcDateString } from './dates.ts';
import { DomainError } from './errors.ts';

export const DEFAULT_AVG_KM_PER_DAY = 35.0;
export const MIN_AVG_KM_PER_DAY = 5.0;
export const MAX_AVG_KM_PER_DAY = 500.0;
export const MAX_ODOMETER_KM = 2_000_000;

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

export type OdometerReadingPoint = {
  reading_km: number;
  recorded_at: Date | string;
  is_correction: boolean;
};

export type MaintenancePlanRecord = {
  id: string;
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
  is_active: boolean;
  notes: string | null;
};

export type EvaluatedPlan = MaintenancePlanRecord & {
  projected_due_date: string | null;
  remaining_km: number | null;
  remaining_days: number | null;
  status: PlanStatus;
};

export type DefaultPlanTemplate = {
  service_type: string;
  title: string;
  category: PlanCategory;
  trigger_type: TriggerType;
  interval_km: number | null;
  interval_months: number | null;
  warning_km_before: number;
  warning_days_before: number;
};

export const STANDARD_DEFAULT_PLANS: readonly DefaultPlanTemplate[] = [
  {
    service_type: 'oil_change',
    title: 'Cambio de aceite y filtro',
    category: 'oil',
    trigger_type: 'mileage',
    interval_km: 5000,
    interval_months: null,
    warning_km_before: 500,
    warning_days_before: 15,
  },
  {
    service_type: 'tire_rotation',
    title: 'Rotación y balanceo de llantas',
    category: 'tires',
    trigger_type: 'mileage',
    interval_km: 10000,
    interval_months: null,
    warning_km_before: 500,
    warning_days_before: 15,
  },
  {
    service_type: 'brake_inspection',
    title: 'Revisión de frenos',
    category: 'brakes',
    trigger_type: 'mileage',
    interval_km: 15000,
    interval_months: null,
    warning_km_before: 500,
    warning_days_before: 15,
  },
  {
    service_type: 'insurance_renewal',
    title: 'Renovación de seguro vehicular',
    category: 'insurance',
    trigger_type: 'date',
    interval_km: null,
    interval_months: 12,
    warning_km_before: 500,
    warning_days_before: 15,
  },
  {
    service_type: 'plate_renewal',
    title: 'Renovación de placa / revisado vehicular',
    category: 'registration',
    trigger_type: 'date',
    interval_km: null,
    interval_months: 12,
    warning_km_before: 500,
    warning_days_before: 15,
  },
] as const;

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * RN-01: Validates monotonic odometer reading or explicit correction with reason.
 */
export function validateMonotonicOdometer(input: {
  currentKm: number;
  newKm: number;
  isCorrection?: boolean;
  correctionReason?: string | null;
}): void {
  const { currentKm, newKm, isCorrection = false, correctionReason } = input;

  if (!Number.isInteger(newKm) || newKm < 0 || newKm > MAX_ODOMETER_KM) {
    throw new DomainError(
      'VALIDATION_ERROR',
      `El kilometraje debe ser un entero entre 0 y ${MAX_ODOMETER_KM}.`,
      400,
      { reading_km: newKm },
    );
  }

  if (newKm < currentKm) {
    if (!isCorrection) {
      throw new DomainError(
        'ODOMETER_REGRESSION',
        `La lectura (${newKm} km) es menor al odómetro actual (${currentKm} km). Marca 'is_correction' y provee un motivo.`,
        422,
        { current_odometer_km: currentKm, reading_km: newKm },
      );
    }
    if (!correctionReason || correctionReason.trim().length < 5) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'Para corregir el odómetro hacia abajo debes indicar un motivo (mínimo 5 caracteres).',
        422,
        { field: 'correction_reason' },
      );
    }
  }
}

/**
 * RN-04: Calculates avg_km_per_day from up to the latest 10 non-correction readings.
 * Falls back to 35.00 km/day when fewer than 2 readings, < 24h span, or non-positive delta.
 */
export function calculateAvgKmPerDay(readings: readonly OdometerReadingPoint[]): number {
  const valid = readings
    .filter((r) => !r.is_correction)
    .map((r) => ({
      reading_km: r.reading_km,
      timestampMs:
        r.recorded_at instanceof Date
          ? r.recorded_at.getTime()
          : new Date(r.recorded_at).getTime(),
    }))
    .filter((r) => Number.isFinite(r.timestampMs))
    .sort((a, b) => a.timestampMs - b.timestampMs)
    .slice(-10);

  if (valid.length < 2) {
    return DEFAULT_AVG_KM_PER_DAY;
  }

  const first = valid[0];
  const last = valid[valid.length - 1];
  if (!first || !last) {
    return DEFAULT_AVG_KM_PER_DAY;
  }

  const daysElapsed = (last.timestampMs - first.timestampMs) / 86_400_000;
  const deltaKm = last.reading_km - first.reading_km;

  if (daysElapsed < 1 || deltaKm <= 0) {
    return DEFAULT_AVG_KM_PER_DAY;
  }

  const rawAvg = deltaKm / daysElapsed;
  const clamped = Math.min(MAX_AVG_KM_PER_DAY, Math.max(MIN_AVG_KM_PER_DAY, rawAvg));
  return round2(clamped);
}

/**
 * RN-02 & RN-03: Resolves initial next_due_km and next_due_date when creating a plan.
 */
export function resolvePlanSchedule(
  input: {
    trigger_type: TriggerType;
    interval_km?: number | null;
    interval_months?: number | null;
    last_service_km?: number | null;
    last_service_date?: string | null;
    next_due_km?: number | null;
    next_due_date?: string | null;
  },
  currentOdometerKm: number,
  now: Date = new Date(),
): {
  last_service_km: number | null;
  last_service_date: string | null;
  next_due_km: number | null;
  next_due_date: string | null;
} {
  const todayUtc = toUtcDateString(now);

  let nextDueKm: number | null = input.next_due_km ?? null;
  let lastServiceKm: number | null = input.last_service_km ?? null;

  if (input.trigger_type === 'mileage' || input.trigger_type === 'both') {
    if (nextDueKm === null) {
      if (!input.interval_km || input.interval_km <= 0) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'interval_km debe ser mayor a 0 para planes por kilometraje.',
          400,
          { field: 'interval_km' },
        );
      }
      const baseKm = lastServiceKm ?? currentOdometerKm;
      if (lastServiceKm === null) {
        lastServiceKm = currentOdometerKm;
      }
      nextDueKm = baseKm + input.interval_km;
    }
  }

  let nextDueDate: string | null = input.next_due_date ? toUtcDateString(input.next_due_date) : null;
  let lastServiceDate: string | null = input.last_service_date
    ? toUtcDateString(input.last_service_date)
    : null;

  if (input.trigger_type === 'date' || input.trigger_type === 'both') {
    if (nextDueDate === null) {
      if (!input.interval_months || input.interval_months <= 0) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'interval_months o next_due_date es obligatorio para planes por fecha.',
          400,
          { field: 'interval_months' },
        );
      }
      const baseDate = lastServiceDate ?? todayUtc;
      if (lastServiceDate === null) {
        lastServiceDate = todayUtc;
      }
      nextDueDate = addMonthsUtc(baseDate, input.interval_months);
    }
  }

  return {
    last_service_km: lastServiceKm,
    last_service_date: lastServiceDate,
    next_due_km: nextDueKm,
    next_due_date: nextDueDate,
  };
}

/**
 * RN-04 & RN-05: Evaluates a plan's status, remaining km/days, and projected due date.
 */
export function evaluatePlan(
  plan: MaintenancePlanRecord,
  currentOdometerKm: number,
  avgKmPerDay: number,
  now: Date = new Date(),
): EvaluatedPlan {
  const todayUtc = toUtcDateString(now);
  const safeAvg = avgKmPerDay > 0 ? avgKmPerDay : DEFAULT_AVG_KM_PER_DAY;

  const remainingKm =
    plan.next_due_km !== null ? plan.next_due_km - currentOdometerKm : null;

  let projectedKmDate: string | null = null;
  if (plan.next_due_km !== null) {
    const positiveRemainingKm = Math.max(0, plan.next_due_km - currentOdometerKm);
    const daysRemaining = Math.ceil(positiveRemainingKm / safeAvg);
    projectedKmDate = addDaysUtc(todayUtc, daysRemaining);
  }

  let projectedDueDate: string | null = null;
  if (plan.trigger_type === 'mileage') {
    projectedDueDate = projectedKmDate;
  } else if (plan.trigger_type === 'date') {
    projectedDueDate = plan.next_due_date;
  } else {
    if (projectedKmDate && plan.next_due_date) {
      projectedDueDate =
        projectedKmDate <= plan.next_due_date ? projectedKmDate : plan.next_due_date;
    } else {
      projectedDueDate = projectedKmDate ?? plan.next_due_date;
    }
  }

  const remainingDays =
    projectedDueDate !== null ? diffDaysUtc(todayUtc, projectedDueDate) : null;

  const dateDaysRemaining =
    plan.next_due_date !== null ? diffDaysUtc(todayUtc, plan.next_due_date) : null;

  const isKmOverdue = plan.next_due_km !== null && currentOdometerKm >= plan.next_due_km;
  const isDateOverdue = plan.next_due_date !== null && todayUtc >= plan.next_due_date;

  let status: PlanStatus = 'OK';
  if (isKmOverdue || isDateOverdue) {
    status = 'OVERDUE';
  } else {
    const isKmDueSoon =
      remainingKm !== null && remainingKm <= plan.warning_km_before;
    const isDateDueSoon =
      dateDaysRemaining !== null && dateDaysRemaining <= plan.warning_days_before;
    if (isKmDueSoon || isDateDueSoon) {
      status = 'DUE_SOON';
    }
  }

  return {
    ...plan,
    status,
    projected_due_date: projectedDueDate,
    remaining_km: remainingKm,
    remaining_days: remainingDays,
  };
}

/**
 * RN-07: Evaluates whether a completed service was on time and computes the next cycle.
 */
export function computeCompletedPlanUpdate(
  plan: MaintenancePlanRecord,
  completion: {
    performed_at: string;
    odometer_km: number;
  },
  avgKmPerDay: number,
  now: Date = new Date(),
): {
  was_on_time: boolean;
  last_service_km: number;
  last_service_date: string;
  next_due_km: number | null;
  next_due_date: string | null;
  status: PlanStatus;
} {
  const performedAt = toUtcDateString(completion.performed_at);
  const kmOnTime =
    plan.next_due_km === null || completion.odometer_km <= plan.next_due_km;
  const dateOnTime =
    plan.next_due_date === null || performedAt <= plan.next_due_date;
  const wasOnTime = kmOnTime && dateOnTime;

  const nextDueKm =
    plan.interval_km !== null && (plan.trigger_type === 'mileage' || plan.trigger_type === 'both')
      ? completion.odometer_km + plan.interval_km
      : plan.next_due_km;

  const nextDueDate =
    plan.interval_months !== null && (plan.trigger_type === 'date' || plan.trigger_type === 'both')
      ? addMonthsUtc(performedAt, plan.interval_months)
      : plan.next_due_date;

  const updatedPlan: MaintenancePlanRecord = {
    ...plan,
    last_service_km: completion.odometer_km,
    last_service_date: performedAt,
    next_due_km: nextDueKm,
    next_due_date: nextDueDate,
  };

  const evaluated = evaluatePlan(updatedPlan, completion.odometer_km, avgKmPerDay, now);

  return {
    was_on_time: wasOnTime,
    last_service_km: completion.odometer_km,
    last_service_date: performedAt,
    next_due_km: nextDueKm,
    next_due_date: nextDueDate,
    status: evaluated.status,
  };
}

/**
 * RN-06: Deterministic deduplication key per plan, severity status, and due cycle.
 */
export function buildDedupKey(
  planId: string,
  status: 'DUE_SOON' | 'OVERDUE',
  nextDueKm: number | null,
  nextDueDate: string | null,
): string {
  return `plan:${planId}:${status}:${nextDueKm ?? 'na'}:${nextDueDate ?? 'na'}`;
}

/**
 * RN-08: Health score percentage (0..100) from active plans.
 */
export function calculateHealthScorePct(plans: readonly { status: PlanStatus; is_active?: boolean }[]): number {
  const active = plans.filter((p) => p.is_active !== false);
  if (active.length === 0) {
    return 100;
  }
  const totalPoints = active.reduce((acc, p) => {
    if (p.status === 'OK') return acc + 1.0;
    if (p.status === 'DUE_SOON') return acc + 0.6;
    return acc;
  }, 0);
  return Math.round((totalPoints / active.length) * 100);
}

export type ServiceExpensePoint = {
  plan_id: string | null;
  category: string;
  performed_at: string;
  cost_amount: number;
  was_on_time: boolean;
};

export type VehicleSpanInput = {
  id: string;
  current_odometer_km: number;
  readings: readonly { reading_km: number }[];
};

/**
 * RN-08: Aggregates dashboard KPIs and breakdowns.
 */
export function calculateDashboardAnalytics(input: {
  plans: readonly EvaluatedPlan[];
  services: readonly ServiceExpensePoint[];
  vehicles: readonly VehicleSpanInput[];
}): {
  kpis: {
    health_score_pct: number;
    total_spent: number;
    cost_per_km: number;
    compliance_rate_pct: number;
    active_plans_count: number;
    overdue_count: number;
    due_soon_count: number;
    ok_count: number;
  };
  monthly_spend: Array<{ month: string; amount: number; count: number }>;
  spend_by_category: Array<{ category: string; amount: number; count: number }>;
  upcoming_plans: EvaluatedPlan[];
} {
  const activePlans = input.plans.filter((p) => p.is_active);
  const okCount = activePlans.filter((p) => p.status === 'OK').length;
  const dueSoonCount = activePlans.filter((p) => p.status === 'DUE_SOON').length;
  const overdueCount = activePlans.filter((p) => p.status === 'OVERDUE').length;
  const healthScorePct = calculateHealthScorePct(activePlans);

  const totalSpent = round2(
    input.services.reduce((sum, s) => sum + Number(s.cost_amount || 0), 0),
  );

  let totalKmSpan = 0;
  for (const v of input.vehicles) {
    if (v.readings.length >= 2) {
      let minKm = Infinity;
      let maxKm = -Infinity;
      for (const r of v.readings) {
        if (r.reading_km < minKm) minKm = r.reading_km;
        if (r.reading_km > maxKm) maxKm = r.reading_km;
      }
      const span = maxKm - minKm;
      if (span > 0) {
        totalKmSpan += span;
      } else if (v.current_odometer_km > 0) {
        totalKmSpan += v.current_odometer_km;
      }
    } else if (v.current_odometer_km > 0) {
      totalKmSpan += v.current_odometer_km;
    }
  }

  const costPerKm = totalKmSpan > 0 ? round2(totalSpent / totalKmSpan) : 0;

  const linkedServices = input.services.filter((s) => s.plan_id !== null);
  let complianceRatePct = 100;
  if (linkedServices.length > 0) {
    const onTimeCount = linkedServices.filter((s) => s.was_on_time).length;
    complianceRatePct = Math.round((onTimeCount / linkedServices.length) * 100);
  } else if (activePlans.length > 0) {
    complianceRatePct = Math.round(
      ((activePlans.length - overdueCount) / activePlans.length) * 100,
    );
  }

  const monthMap = new Map<string, { amount: number; count: number }>();
  const categoryMap = new Map<string, { amount: number; count: number }>();

  for (const s of input.services) {
    const monthKey = toUtcDateString(s.performed_at).slice(0, 7);
    const mEntry = monthMap.get(monthKey) ?? { amount: 0, count: 0 };
    mEntry.amount += Number(s.cost_amount || 0);
    mEntry.count += 1;
    monthMap.set(monthKey, mEntry);

    const cEntry = categoryMap.get(s.category) ?? { amount: 0, count: 0 };
    cEntry.amount += Number(s.cost_amount || 0);
    cEntry.count += 1;
    categoryMap.set(s.category, cEntry);
  }

  const monthlySpend = Array.from(monthMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, data]) => ({
      month,
      amount: round2(data.amount),
      count: data.count,
    }));

  const spendByCategory = Array.from(categoryMap.entries())
    .sort((a, b) => b[1].amount - a[1].amount)
    .map(([category, data]) => ({
      category,
      amount: round2(data.amount),
      count: data.count,
    }));

  const statusOrder: Record<PlanStatus, number> = {
    OVERDUE: 0,
    DUE_SOON: 1,
    OK: 2,
  };

  const upcomingPlans = [...activePlans].sort((a, b) => {
    const sDiff = statusOrder[a.status] - statusOrder[b.status];
    if (sDiff !== 0) return sDiff;
    const dA = a.projected_due_date ?? '9999-12-31';
    const dB = b.projected_due_date ?? '9999-12-31';
    return dA.localeCompare(dB);
  });

  return {
    kpis: {
      health_score_pct: healthScorePct,
      total_spent: totalSpent,
      cost_per_km: costPerKm,
      compliance_rate_pct: complianceRatePct,
      active_plans_count: activePlans.length,
      overdue_count: overdueCount,
      due_soon_count: dueSoonCount,
      ok_count: okCount,
    },
    monthly_spend: monthlySpend,
    spend_by_category: spendByCategory,
    upcoming_plans: upcomingPlans,
  };
}
