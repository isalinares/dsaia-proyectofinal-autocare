import { describe, expect, it } from 'vitest';
import { addDaysUtc, addMonthsUtc, diffDaysUtc } from '../../../src/api/domain/dates.ts';
import { DomainError } from '../../../src/api/domain/errors.ts';
import {
  DEFAULT_AVG_KM_PER_DAY,
  MAX_AVG_KM_PER_DAY,
  MAX_ODOMETER_KM,
  MIN_AVG_KM_PER_DAY,
  STANDARD_DEFAULT_PLANS,
  buildDedupKey,
  calculateAvgKmPerDay,
  calculateDashboardAnalytics,
  calculateHealthScorePct,
  computeCompletedPlanUpdate,
  evaluatePlan,
  resolvePlanSchedule,
  validateMonotonicOdometer,
  type MaintenancePlanRecord,
} from '../../../src/api/domain/preventive.ts';

function makePlan(overrides: Partial<MaintenancePlanRecord> = {}): MaintenancePlanRecord {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    vehicle_id: '00000000-0000-4000-8000-000000000010',
    user_id: '00000000-0000-4000-8000-000000000100',
    service_type: 'oil_change',
    title: 'Cambio de aceite y filtro',
    category: 'oil',
    trigger_type: 'mileage',
    interval_km: 5000,
    interval_months: null,
    last_service_km: 40000,
    last_service_date: '2026-09-01',
    next_due_km: 45000,
    next_due_date: null,
    warning_km_before: 500,
    warning_days_before: 15,
    status: 'OK',
    is_active: true,
    notes: null,
    ...overrides,
  };
}

describe('Motor Preventivo — RN-01: validateMonotonicOdometer', () => {
  it('permite lecturas iguales o mayores al odómetro actual', () => {
    expect(() => validateMonotonicOdometer({ currentKm: 45000, newKm: 45000 })).not.toThrow();
    expect(() => validateMonotonicOdometer({ currentKm: 45000, newKm: 45500 })).not.toThrow();
  });

  it('rechaza valores negativos, decimales o superiores al límite máximo', () => {
    expect(() => validateMonotonicOdometer({ currentKm: 1000, newKm: -1 })).toThrowError(
      DomainError,
    );
    expect(() => validateMonotonicOdometer({ currentKm: 1000, newKm: 1000.5 })).toThrowError(
      DomainError,
    );
    expect(() =>
      validateMonotonicOdometer({ currentKm: 1000, newKm: MAX_ODOMETER_KM + 1 }),
    ).toThrowError(DomainError);
  });

  it('rechaza regresión de odómetro con 422 ODOMETER_REGRESSION cuando no es corrección', () => {
    try {
      validateMonotonicOdometer({ currentKm: 45000, newKm: 44200 });
      expect.unreachable('Debió lanzar DomainError');
    } catch (err) {
      expect(err).toBeInstanceOf(DomainError);
      const domainErr = err as DomainError;
      expect(domainErr.code).toBe('ODOMETER_REGRESSION');
      expect(domainErr.statusCode).toBe(422);
    }
  });

  it('exige correction_reason de al menos 5 caracteres al corregir hacia abajo', () => {
    expect(() =>
      validateMonotonicOdometer({
        currentKm: 45000,
        newKm: 44200,
        isCorrection: true,
        correctionReason: 'abc',
      }),
    ).toThrowError(DomainError);

    expect(() =>
      validateMonotonicOdometer({
        currentKm: 45000,
        newKm: 44200,
        isCorrection: true,
        correctionReason: 'Error de tipeo en lectura anterior',
      }),
    ).not.toThrow();
  });
});

describe('Motor Preventivo — RN-04: calculateAvgKmPerDay', () => {
  it('retorna el fallback de 35 km/día con menos de 2 lecturas válidas', () => {
    expect(calculateAvgKmPerDay([])).toBe(DEFAULT_AVG_KM_PER_DAY);
    expect(
      calculateAvgKmPerDay([
        { reading_km: 40000, recorded_at: '2026-12-01T12:00:00Z', is_correction: false },
      ]),
    ).toBe(DEFAULT_AVG_KM_PER_DAY);
  });

  it('ignora lecturas marcadas como corrección y retorna fallback si el lapso es < 24h o delta <= 0', () => {
    expect(
      calculateAvgKmPerDay([
        { reading_km: 40000, recorded_at: '2026-12-01T10:00:00Z', is_correction: false },
        { reading_km: 40100, recorded_at: '2026-12-01T20:00:00Z', is_correction: false },
      ]),
    ).toBe(DEFAULT_AVG_KM_PER_DAY);

    expect(
      calculateAvgKmPerDay([
        { reading_km: 40000, recorded_at: '2026-12-01T10:00:00Z', is_correction: false },
        { reading_km: 41000, recorded_at: '2026-12-10T10:00:00Z', is_correction: true },
      ]),
    ).toBe(DEFAULT_AVG_KM_PER_DAY);

    expect(
      calculateAvgKmPerDay([
        { reading_km: 40000, recorded_at: '2026-12-01T10:00:00Z', is_correction: false },
        { reading_km: 40000, recorded_at: '2026-12-05T10:00:00Z', is_correction: false },
      ]),
    ).toBe(DEFAULT_AVG_KM_PER_DAY);
  });

  it('calcula el promedio real por fechas y acota al rango [5.0, 500.0] km/día', () => {
    const avg = calculateAvgKmPerDay([
      { reading_km: 40000, recorded_at: '2026-12-01T00:00:00Z', is_correction: false },
      { reading_km: 40500, recorded_at: '2026-12-11T00:00:00Z', is_correction: false },
    ]);
    expect(avg).toBe(50);

    const lowAvg = calculateAvgKmPerDay([
      { reading_km: 40000, recorded_at: '2026-11-01T00:00:00Z', is_correction: false },
      { reading_km: 40030, recorded_at: '2026-12-01T00:00:00Z', is_correction: false },
    ]);
    expect(lowAvg).toBe(MIN_AVG_KM_PER_DAY);

    const highAvg = calculateAvgKmPerDay([
      { reading_km: 40000, recorded_at: '2026-12-01T00:00:00Z', is_correction: false },
      { reading_km: 42000, recorded_at: '2026-12-02T00:00:00Z', is_correction: false },
    ]);
    expect(highAvg).toBe(MAX_AVG_KM_PER_DAY);
  });

  it('usa ventana de hasta las últimas 10 lecturas válidas ordenadas por fecha', () => {
    const readings = Array.from({ length: 12 }, (_, idx) => ({
      reading_km: idx < 2 ? idx * 100 : 10000 + (idx - 2) * 100,
      recorded_at: new Date(Date.UTC(2026, 10, 1 + idx, 0, 0, 0)).toISOString(),
      is_correction: false,
    }));
    // Últimas 10 lecturas van de día 3 (10000 km) a día 12 (10900 km) => 900 km / 9 días = 100 km/día
    expect(calculateAvgKmPerDay(readings)).toBe(100);
  });
});

describe('Motor Preventivo — RN-02 & RN-03: resolvePlanSchedule y fechas UTC', () => {
  it('incluye exactamente los 5 planes estándar recomendados', () => {
    expect(STANDARD_DEFAULT_PLANS).toHaveLength(5);
    const categories = STANDARD_DEFAULT_PLANS.map((p) => p.category);
    expect(categories).toEqual(['oil', 'tires', 'brakes', 'insurance', 'registration']);
  });

  it('calcula next_due_km y next_due_date con ajuste determinístico de fin de mes', () => {
    const now = new Date('2026-01-31T12:00:00Z');
    const mileagePlan = resolvePlanSchedule(
      { trigger_type: 'mileage', interval_km: 5000 },
      40000,
      now,
    );
    expect(mileagePlan.last_service_km).toBe(40000);
    expect(mileagePlan.next_due_km).toBe(45000);

    const datePlan = resolvePlanSchedule(
      { trigger_type: 'date', interval_months: 1 },
      40000,
      now,
    );
    expect(datePlan.last_service_date).toBe('2026-01-31');
    expect(datePlan.next_due_date).toBe('2026-02-28');
    expect(addMonthsUtc('2024-01-31', 1)).toBe('2024-02-29'); // año bisiesto
    expect(diffDaysUtc('2026-12-01', '2026-12-16')).toBe(15);
  });

  it('valida parámetros requeridos en resolvePlanSchedule', () => {
    expect(() =>
      resolvePlanSchedule({ trigger_type: 'mileage', interval_km: 0 }, 10000),
    ).toThrowError(DomainError);
    expect(() =>
      resolvePlanSchedule({ trigger_type: 'date', interval_months: 0 }, 10000),
    ).toThrowError(DomainError);
  });
});

describe('Motor Preventivo — RN-05: evaluatePlan (OK / DUE_SOON / OVERDUE y bordes exactos)', () => {
  const fixedNow = new Date('2026-12-13T10:00:00Z');

  it('evalúa plan por kilometraje en bordes exactos: 501 OK, 500 DUE_SOON, 0 OVERDUE', () => {
    const plan = makePlan({ next_due_km: 45000, warning_km_before: 500 });

    const okEval = evaluatePlan(plan, 44499, 50, fixedNow);
    expect(okEval.status).toBe('OK');
    expect(okEval.remaining_km).toBe(501);

    const exactBoundaryEval = evaluatePlan(plan, 44500, 50, fixedNow);
    expect(exactBoundaryEval.status).toBe('DUE_SOON');
    expect(exactBoundaryEval.remaining_km).toBe(500);
    expect(exactBoundaryEval.projected_due_date).toBe(addDaysUtc('2026-12-13', 10));

    const overdueExact = evaluatePlan(plan, 45000, 50, fixedNow);
    expect(overdueExact.status).toBe('OVERDUE');
    expect(overdueExact.remaining_km).toBe(0);

    const overduePast = evaluatePlan(plan, 45200, 50, fixedNow);
    expect(overduePast.status).toBe('OVERDUE');
    expect(overduePast.remaining_km).toBe(-200);
  });

  it('evalúa plan por fecha en bordes exactos: 16 días OK, 15 días DUE_SOON, 0 días OVERDUE', () => {
    const baseDatePlan = makePlan({
      trigger_type: 'date',
      interval_km: null,
      interval_months: 12,
      last_service_km: null,
      next_due_km: null,
      warning_days_before: 15,
    });

    const okDate = evaluatePlan(
      { ...baseDatePlan, next_due_date: addDaysUtc('2026-12-13', 16) },
      44000,
      35,
      fixedNow,
    );
    expect(okDate.status).toBe('OK');
    expect(okDate.remaining_days).toBe(16);

    const exactBoundaryDate = evaluatePlan(
      { ...baseDatePlan, next_due_date: addDaysUtc('2026-12-13', 15) },
      44000,
      35,
      fixedNow,
    );
    expect(exactBoundaryDate.status).toBe('DUE_SOON');
    expect(exactBoundaryDate.remaining_days).toBe(15);

    const dueToday = evaluatePlan(
      { ...baseDatePlan, next_due_date: '2026-12-13' },
      44000,
      35,
      fixedNow,
    );
    expect(dueToday.status).toBe('OVERDUE');
    expect(dueToday.remaining_days).toBe(0);
  });

  it('elige la fecha proyectada más cercana en trigger_type "both"', () => {
    const bothPlan = makePlan({
      trigger_type: 'both',
      interval_km: 5000,
      interval_months: 6,
      next_due_km: 45400, // 400 km / 40 km/día = 10 días -> 2026-12-23
      next_due_date: '2027-01-15',
    });

    const evaluated = evaluatePlan(bothPlan, 45000, 40, fixedNow);
    expect(evaluated.status).toBe('DUE_SOON');
    expect(evaluated.projected_due_date).toBe('2026-12-23');
  });
});

describe('Motor Preventivo — RN-06, RN-07 & RN-08: completado, deduplicación y analítica', () => {
  it('computeCompletedPlanUpdate marca was_on_time y recalcula el siguiente ciclo', () => {
    const plan = makePlan({ next_due_km: 45000, interval_km: 5000 });
    const now = new Date('2026-12-13T10:00:00Z');

    const onTime = computeCompletedPlanUpdate(
      plan,
      { performed_at: '2026-12-13', odometer_km: 44900 },
      40,
      now,
    );
    expect(onTime.was_on_time).toBe(true);
    expect(onTime.last_service_km).toBe(44900);
    expect(onTime.next_due_km).toBe(49900);
    expect(onTime.status).toBe('OK');

    const late = computeCompletedPlanUpdate(
      plan,
      { performed_at: '2026-12-13', odometer_km: 45300 },
      40,
      now,
    );
    expect(late.was_on_time).toBe(false);
    expect(late.next_due_km).toBe(50300);
  });

  it('buildDedupKey genera clave determinística por plan, estado y ciclo', () => {
    expect(buildDedupKey('plan-1', 'DUE_SOON', 45000, null)).toBe('plan:plan-1:DUE_SOON:45000:na');
    expect(buildDedupKey('plan-2', 'OVERDUE', null, '2026-12-10')).toBe(
      'plan:plan-2:OVERDUE:na:2026-12-10',
    );
  });

  it('calculateHealthScorePct pondera OK=1.0, DUE_SOON=0.6, OVERDUE=0.0', () => {
    expect(calculateHealthScorePct([])).toBe(100);
    expect(
      calculateHealthScorePct([
        { status: 'OK', is_active: true },
        { status: 'DUE_SOON', is_active: true },
        { status: 'OVERDUE', is_active: true },
        { status: 'OVERDUE', is_active: false }, // inactivo se excluye
      ]),
    ).toBe(53); // (1.0 + 0.6 + 0.0) / 3 * 100 = 53.33 -> 53
  });

  it('calculateDashboardAnalytics agrega KPIs, gasto mensual y gasto por categoría', () => {
    const fixedNow = new Date('2026-12-13T10:00:00Z');
    const plans = [
      evaluatePlan(makePlan({ id: 'p1', next_due_km: 45000 }), 44600, 40, fixedNow), // DUE_SOON
      evaluatePlan(makePlan({ id: 'p2', next_due_km: 50000 }), 44600, 40, fixedNow), // OK
    ];

    const analytics = calculateDashboardAnalytics({
      plans,
      services: [
        {
          plan_id: 'p1',
          category: 'oil',
          performed_at: '2026-10-15',
          cost_amount: 80,
          was_on_time: true,
        },
        {
          plan_id: 'p2',
          category: 'tires',
          performed_at: '2026-11-20',
          cost_amount: 220,
          was_on_time: false,
        },
        {
          plan_id: null,
          category: 'oil',
          performed_at: '2026-11-25',
          cost_amount: 40,
          was_on_time: true,
        },
      ],
      vehicles: [
        {
          id: 'v1',
          current_odometer_km: 44600,
          readings: [{ reading_km: 42600 }, { reading_km: 44600 }],
        },
      ],
    });

    expect(analytics.kpis.health_score_pct).toBe(80);
    expect(analytics.kpis.total_spent).toBe(340);
    expect(analytics.kpis.cost_per_km).toBe(0.17); // 340 / 2000
    expect(analytics.kpis.compliance_rate_pct).toBe(50); // 1 de 2 servicios vinculados a tiempo
    expect(analytics.kpis.active_plans_count).toBe(2);
    expect(analytics.kpis.due_soon_count).toBe(1);
    expect(analytics.kpis.ok_count).toBe(1);
    expect(analytics.monthly_spend).toEqual([
      { month: '2026-10', amount: 80, count: 1 },
      { month: '2026-11', amount: 260, count: 2 },
    ]);
    expect(analytics.spend_by_category).toEqual([
      { category: 'tires', amount: 220, count: 1 },
      { category: 'oil', amount: 120, count: 2 },
    ]);
  });
});
