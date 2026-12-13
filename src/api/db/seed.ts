import type { DbClient } from './client.ts';
import { addDaysUtc, addMonthsUtc, toUtcDateString } from '../domain/dates.ts';
import {
  STANDARD_DEFAULT_PLANS,
  calculateAvgKmPerDay,
  evaluatePlan,
  resolvePlanSchedule,
} from '../domain/preventive.ts';
import { insertOdometerReading } from '../repositories/odometerRepo.ts';
import { insertPlan, updatePlanStatus } from '../repositories/plansRepo.ts';
import { insertServiceExpense } from '../repositories/servicesRepo.ts';
import { createUser, findUserByEmail } from '../repositories/usersRepo.ts';
import {
  insertVehicle,
  listVehiclesByUser,
  updateVehicleOdometerStats,
} from '../repositories/vehiclesRepo.ts';
import { hashPassword } from '../security/auth.ts';
import { evaluateRemindersForUser } from '../services/reminders.ts';

function daysAgoIso(now: Date, daysAgo: number): string {
  return new Date(now.getTime() - daysAgo * 86_400_000).toISOString();
}

function monthsAgoDate(todayUtc: string, monthsAgo: number): string {
  return addMonthsUtc(todayUtc, -monthsAgo);
}

export async function seedDatabase(
  db: DbClient,
  now: Date = new Date(),
): Promise<{
  seeded: boolean;
  users: string[];
}> {
  const todayUtc = toUtcDateString(now);

  // 1. Ensure demo users exist
  let isabella = await findUserByEmail(db, 'isabella@autocare.local');
  if (!isabella) {
    const hash = await hashPassword('AutoCare2026!');
    const created = await createUser(db, {
      email: 'isabella@autocare.local',
      full_name: 'Isabella Linares',
      password_hash: hash,
    });
    isabella = { ...created, password_hash: hash };
  }

  let carlos = await findUserByEmail(db, 'demo2@autocare.local');
  if (!carlos) {
    const hash = await hashPassword('AutoCare2026!');
    const created = await createUser(db, {
      email: 'demo2@autocare.local',
      full_name: 'Carlos Mendoza',
      password_hash: hash,
    });
    carlos = { ...created, password_hash: hash };
  }

  let didSeedVehicles = false;

  // 2. Seed Isabella's fleet if empty
  const isabellaVehicles = await listVehiclesByUser(db, isabella.id);
  if (isabellaVehicles.length === 0) {
    didSeedVehicles = true;

    // Vehicle 1: Toyota Corolla Cross 2023
    const v1 = await insertVehicle(db, isabella.id, {
      alias: 'Corolla Cross',
      make: 'Toyota',
      model: 'Corolla Cross',
      year: 2023,
      license_plate: 'PA-4821',
      vin: 'JTMAAAA1234567890',
      fuel_type: 'hybrid',
      current_odometer_km: 44650,
      avg_km_per_day: 42.5,
    });

    const v1Readings = [
      { reading_km: 42100, recorded_at: daysAgoIso(now, 60), source: 'initial' as const },
      { reading_km: 42740, recorded_at: daysAgoIso(now, 45), source: 'manual' as const },
      { reading_km: 43380, recorded_at: daysAgoIso(now, 30), source: 'service' as const },
      { reading_km: 44010, recorded_at: daysAgoIso(now, 15), source: 'manual' as const },
      { reading_km: 44650, recorded_at: daysAgoIso(now, 0), source: 'manual' as const },
    ];
    for (const r of v1Readings) {
      await insertOdometerReading(db, {
        vehicle_id: v1.id,
        user_id: isabella.id,
        reading_km: r.reading_km,
        recorded_at: r.recorded_at,
        is_correction: false,
        source: r.source,
      });
    }
    const v1Avg = calculateAvgKmPerDay(
      v1Readings.map((r) => ({ ...r, is_correction: false })),
    );
    await updateVehicleOdometerStats(db, v1.id, isabella.id, 44650, v1Avg);

    const v1PlansSpec = [
      {
        service_type: 'oil_change',
        title: 'Cambio de aceite y filtro',
        category: 'oil' as const,
        trigger_type: 'mileage' as const,
        interval_km: 5000,
        interval_months: null,
        last_service_km: 40000,
        last_service_date: monthsAgoDate(todayUtc, 3),
        next_due_km: 45000,
        next_due_date: null,
        warning_km_before: 500,
        warning_days_before: 15,
      },
      {
        service_type: 'brake_inspection',
        title: 'Revisión de frenos',
        category: 'brakes' as const,
        trigger_type: 'mileage' as const,
        interval_km: 15000,
        interval_months: null,
        last_service_km: 29500,
        last_service_date: monthsAgoDate(todayUtc, 6),
        next_due_km: 44500,
        next_due_date: null,
        warning_km_before: 500,
        warning_days_before: 15,
      },
      {
        service_type: 'tire_rotation',
        title: 'Rotación y balanceo de llantas',
        category: 'tires' as const,
        trigger_type: 'mileage' as const,
        interval_km: 10000,
        interval_months: null,
        last_service_km: 38000,
        last_service_date: monthsAgoDate(todayUtc, 4),
        next_due_km: 48000,
        next_due_date: null,
        warning_km_before: 500,
        warning_days_before: 15,
      },
      {
        service_type: 'insurance_renewal',
        title: 'Renovación de seguro vehicular',
        category: 'insurance' as const,
        trigger_type: 'date' as const,
        interval_km: null,
        interval_months: 12,
        last_service_km: null,
        last_service_date: addDaysUtc(todayUtc, -355),
        next_due_km: null,
        next_due_date: addDaysUtc(todayUtc, 10),
        warning_km_before: 500,
        warning_days_before: 15,
      },
      {
        service_type: 'plate_renewal',
        title: 'Renovación de placa / revisado vehicular',
        category: 'registration' as const,
        trigger_type: 'date' as const,
        interval_km: null,
        interval_months: 12,
        last_service_km: null,
        last_service_date: addDaysUtc(todayUtc, -225),
        next_due_km: null,
        next_due_date: addDaysUtc(todayUtc, 140),
        warning_km_before: 500,
        warning_days_before: 15,
      },
    ];

    const v1PlansByType = new Map<string, string>();
    for (const p of v1PlansSpec) {
      const inserted = await insertPlan(db, {
        vehicle_id: v1.id,
        user_id: isabella.id,
        ...p,
        status: 'OK',
        is_active: true,
      });
      const evaluated = evaluatePlan(inserted, 44650, v1Avg, now);
      await updatePlanStatus(db, inserted.id, isabella.id, evaluated.status);
      v1PlansByType.set(p.service_type, inserted.id);
    }

    // 6 historical services/expenses over last 6 months for Corolla Cross
    const v1Services = [
      {
        plan_id: v1PlansByType.get('oil_change') ?? null,
        category: 'oil',
        title: 'Cambio de aceite sintético 0W-20 y filtro',
        performed_at: monthsAgoDate(todayUtc, 5),
        odometer_km: 35000,
        cost_amount: 72.5,
        provider_name: 'Toyota Servicio Autorizado',
        was_on_time: true,
        notes: 'Aceite full sintético y revisión multipunto.',
      },
      {
        plan_id: v1PlansByType.get('tire_rotation') ?? null,
        category: 'tires',
        title: 'Rotación, balanceo y alineación',
        performed_at: monthsAgoDate(todayUtc, 4),
        odometer_km: 38000,
        cost_amount: 65.0,
        provider_name: 'Llantas del Istmo',
        was_on_time: true,
        notes: 'Presión calibrada a 33 PSI.',
      },
      {
        plan_id: v1PlansByType.get('oil_change') ?? null,
        category: 'oil',
        title: 'Cambio de aceite y filtro 40,000 km',
        performed_at: monthsAgoDate(todayUtc, 3),
        odometer_km: 40000,
        cost_amount: 78.0,
        provider_name: 'Toyota Servicio Autorizado',
        was_on_time: true,
        notes: 'Incluyó reemplazo de arandela de cárter.',
      },
      {
        plan_id: null,
        category: 'filters',
        title: 'Reemplazo de filtro de cabina y aire',
        performed_at: monthsAgoDate(todayUtc, 2),
        odometer_km: 41800,
        cost_amount: 48.0,
        provider_name: 'AutoPartes Express',
        was_on_time: true,
        notes: 'Filtro de carbón activado.',
      },
      {
        plan_id: v1PlansByType.get('plate_renewal') ?? null,
        category: 'registration',
        title: 'Revisado vehicular y sticker de placa',
        performed_at: monthsAgoDate(todayUtc, 1),
        odometer_km: 43380,
        cost_amount: 55.0,
        provider_name: 'SERTRACEN',
        was_on_time: true,
        notes: 'Inspección de emisiones aprobada.',
      },
      {
        plan_id: null,
        category: 'fuel',
        title: 'Tanque lleno gasolina 95 octanos',
        performed_at: addDaysUtc(todayUtc, -6),
        odometer_km: 44320,
        cost_amount: 46.25,
        provider_name: 'Estación Delta Vía España',
        was_on_time: true,
        notes: 'Rendimiento híbrido óptimo.',
      },
    ];
    for (const s of v1Services) {
      await insertServiceExpense(db, {
        vehicle_id: v1.id,
        user_id: isabella.id,
        ...s,
        currency: 'USD',
      });
    }

    // Vehicle 2: Kia Sportage 2021
    const v2 = await insertVehicle(db, isabella.id, {
      alias: 'Sportage Familiar',
      make: 'Kia',
      model: 'Sportage',
      year: 2021,
      license_plate: 'PA-9034',
      vin: 'KNDPB3AC1M7123456',
      fuel_type: 'gasoline',
      current_odometer_km: 68200,
      avg_km_per_day: 36.67,
    });

    const v2Readings = [
      { reading_km: 67100, recorded_at: daysAgoIso(now, 30), source: 'initial' as const },
      { reading_km: 67650, recorded_at: daysAgoIso(now, 15), source: 'manual' as const },
      { reading_km: 68200, recorded_at: daysAgoIso(now, 0), source: 'manual' as const },
    ];
    for (const r of v2Readings) {
      await insertOdometerReading(db, {
        vehicle_id: v2.id,
        user_id: isabella.id,
        reading_km: r.reading_km,
        recorded_at: r.recorded_at,
        is_correction: false,
        source: r.source,
      });
    }
    const v2Avg = calculateAvgKmPerDay(
      v2Readings.map((r) => ({ ...r, is_correction: false })),
    );
    await updateVehicleOdometerStats(db, v2.id, isabella.id, 68200, v2Avg);

    const v2PlansSpec = [
      {
        service_type: 'oil_change',
        title: 'Cambio de aceite y filtro',
        category: 'oil' as const,
        trigger_type: 'mileage' as const,
        interval_km: 5000,
        interval_months: null,
        last_service_km: 65000,
        last_service_date: monthsAgoDate(todayUtc, 3),
        next_due_km: 70000,
        next_due_date: null,
        warning_km_before: 500,
        warning_days_before: 15,
      },
      {
        service_type: 'tire_rotation',
        title: 'Rotación y balanceo de llantas',
        category: 'tires' as const,
        trigger_type: 'mileage' as const,
        interval_km: 10000,
        interval_months: null,
        last_service_km: 58600,
        last_service_date: monthsAgoDate(todayUtc, 7),
        next_due_km: 68600,
        next_due_date: null,
        warning_km_before: 500,
        warning_days_before: 15,
      },
      {
        service_type: 'brake_inspection',
        title: 'Revisión de frenos',
        category: 'brakes' as const,
        trigger_type: 'mileage' as const,
        interval_km: 15000,
        interval_months: null,
        last_service_km: 60000,
        last_service_date: monthsAgoDate(todayUtc, 5),
        next_due_km: 75000,
        next_due_date: null,
        warning_km_before: 500,
        warning_days_before: 15,
      },
      {
        service_type: 'insurance_renewal',
        title: 'Renovación de seguro vehicular',
        category: 'insurance' as const,
        trigger_type: 'date' as const,
        interval_km: null,
        interval_months: 12,
        last_service_km: null,
        last_service_date: monthsAgoDate(todayUtc, 6),
        next_due_km: null,
        next_due_date: addMonthsUtc(todayUtc, 6),
        warning_km_before: 500,
        warning_days_before: 15,
      },
      {
        service_type: 'plate_renewal',
        title: 'Renovación de placa / revisado vehicular',
        category: 'registration' as const,
        trigger_type: 'date' as const,
        interval_km: null,
        interval_months: 12,
        last_service_km: null,
        last_service_date: monthsAgoDate(todayUtc, 8),
        next_due_km: null,
        next_due_date: addMonthsUtc(todayUtc, 4),
        warning_km_before: 500,
        warning_days_before: 15,
      },
    ];

    for (const p of v2PlansSpec) {
      const inserted = await insertPlan(db, {
        vehicle_id: v2.id,
        user_id: isabella.id,
        ...p,
        status: 'OK',
        is_active: true,
      });
      const evaluated = evaluatePlan(inserted, 68200, v2Avg, now);
      await updatePlanStatus(db, inserted.id, isabella.id, evaluated.status);
    }

    const v2Services = [
      {
        category: 'insurance',
        title: 'Póliza cobertura completa anual',
        performed_at: monthsAgoDate(todayUtc, 6),
        odometer_km: 61500,
        cost_amount: 420.0,
        provider_name: 'ASSA Seguros',
        was_on_time: true,
      },
      {
        category: 'oil',
        title: 'Mantenimiento 65,000 km',
        performed_at: monthsAgoDate(todayUtc, 3),
        odometer_km: 65000,
        cost_amount: 85.0,
        provider_name: 'Kia Taller Central',
        was_on_time: true,
      },
      {
        category: 'battery',
        title: 'Reemplazo de batería AGM 12V',
        performed_at: monthsAgoDate(todayUtc, 1),
        odometer_km: 67200,
        cost_amount: 145.0,
        provider_name: 'Baterías Panamá',
        was_on_time: true,
      },
    ];
    for (const s of v2Services) {
      await insertServiceExpense(db, {
        vehicle_id: v2.id,
        user_id: isabella.id,
        ...s,
        currency: 'USD',
      });
    }

    // Generate initial notifications for Isabella's due/overdue plans
    await evaluateRemindersForUser(
      db,
      { NOTIFICATION_MODE: 'simulated' },
      isabella.id,
      { channel: 'in_app' },
      now,
    );
  }

  // 3. Seed secondary user's vehicle if empty
  const carlosVehicles = await listVehiclesByUser(db, carlos.id);
  if (carlosVehicles.length === 0) {
    didSeedVehicles = true;
    const cv = await insertVehicle(db, carlos.id, {
      alias: 'Civic Urbano',
      make: 'Honda',
      model: 'Civic',
      year: 2020,
      license_plate: 'PA-7712',
      vin: '2HGFC2F59LH000111',
      fuel_type: 'gasoline',
      current_odometer_km: 52100,
      avg_km_per_day: 35.0,
    });
    await insertOdometerReading(db, {
      vehicle_id: cv.id,
      user_id: carlos.id,
      reading_km: 52100,
      recorded_at: now.toISOString(),
      is_correction: false,
      source: 'initial',
    });
    for (const tpl of STANDARD_DEFAULT_PLANS) {
      const schedule = resolvePlanSchedule(
        {
          trigger_type: tpl.trigger_type,
          interval_km: tpl.interval_km,
          interval_months: tpl.interval_months,
        },
        52100,
        now,
      );
      await insertPlan(db, {
        vehicle_id: cv.id,
        user_id: carlos.id,
        service_type: tpl.service_type,
        title: tpl.title,
        category: tpl.category,
        trigger_type: tpl.trigger_type,
        interval_km: tpl.interval_km,
        interval_months: tpl.interval_months,
        last_service_km: schedule.last_service_km,
        last_service_date: schedule.last_service_date,
        next_due_km: schedule.next_due_km,
        next_due_date: schedule.next_due_date,
        warning_km_before: tpl.warning_km_before,
        warning_days_before: tpl.warning_days_before,
        status: 'OK',
        is_active: true,
      });
    }
  }

  return {
    seeded: didSeedVehicles,
    users: [isabella.email, carlos.email],
  };
}
