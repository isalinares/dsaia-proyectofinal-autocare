import PDFDocument from 'pdfkit';
import type { DbClient } from '../db/client.ts';
import { buildCsvDocument } from '../domain/csv.ts';
import { toUtcDateString } from '../domain/dates.ts';
import { DomainError } from '../domain/errors.ts';
import {
  calculateDashboardAnalytics,
  evaluatePlan,
  type EvaluatedPlan,
} from '../domain/preventive.ts';
import type { ServiceExpenseRow, VehicleRow } from '../repositories/mappers.ts';
import { listOdometerReadingsByUser } from '../repositories/odometerRepo.ts';
import { listPlansByUser } from '../repositories/plansRepo.ts';
import { listServicesByUser } from '../repositories/servicesRepo.ts';
import { findVehicleById, listVehiclesByUser } from '../repositories/vehiclesRepo.ts';

async function loadScopedReportData(
  db: DbClient,
  userId: string,
  vehicleId?: string,
  now: Date = new Date(),
): Promise<{
  vehicles: VehicleRow[];
  evaluatedPlans: EvaluatedPlan[];
  services: ServiceExpenseRow[];
  analytics: ReturnType<typeof calculateDashboardAnalytics>;
}> {
  let vehicles: VehicleRow[];
  if (vehicleId) {
    const found = await findVehicleById(db, vehicleId, userId);
    if (!found) {
      throw new DomainError('NOT_FOUND', 'Vehículo no encontrado.', 404);
    }
    vehicles = [found];
  } else {
    vehicles = await listVehiclesByUser(db, userId);
  }

  const [rawPlans, services, readings] = await Promise.all([
    listPlansByUser(db, userId, vehicleId),
    listServicesByUser(db, userId, vehicleId),
    listOdometerReadingsByUser(db, userId, vehicleId),
  ]);

  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const readingsByVehicle = new Map<string, { reading_km: number }[]>();
  for (const r of readings) {
    const arr = readingsByVehicle.get(r.vehicle_id) ?? [];
    arr.push({ reading_km: r.reading_km });
    readingsByVehicle.set(r.vehicle_id, arr);
  }

  const evaluatedPlans = rawPlans.map((p) => {
    const v = vehicleMap.get(p.vehicle_id);
    return evaluatePlan(
      p,
      v?.current_odometer_km ?? 0,
      v?.avg_km_per_day ?? 35,
      now,
    );
  });

  const analytics = calculateDashboardAnalytics({
    plans: evaluatedPlans,
    services,
    vehicles: vehicles.map((v) => ({
      id: v.id,
      current_odometer_km: v.current_odometer_km,
      readings: readingsByVehicle.get(v.id) ?? [],
    })),
  });

  return {
    vehicles,
    evaluatedPlans,
    services,
    analytics,
  };
}

export async function getDashboardReport(
  db: DbClient,
  userId: string,
  vehicleId?: string,
  now: Date = new Date(),
) {
  const { vehicles, analytics } = await loadScopedReportData(db, userId, vehicleId, now);
  return {
    scope: {
      vehicleId: vehicleId ?? null,
      vehicle_count: vehicles.length,
    },
    ...analytics,
  };
}

export async function generateCsvReport(
  db: DbClient,
  userId: string,
  vehicleId?: string,
  now: Date = new Date(),
): Promise<string> {
  const { vehicles, services } = await loadScopedReportData(db, userId, vehicleId, now);
  const aliasByVehicle = new Map(vehicles.map((v) => [v.id, v.alias]));

  const headers = [
    'vehicle_alias',
    'performed_at',
    'category',
    'title',
    'odometer_km',
    'cost_amount',
    'currency',
    'provider_name',
    'was_on_time',
    'notes',
  ];

  const rows = services.map((s) => [
    aliasByVehicle.get(s.vehicle_id) ?? '',
    s.performed_at,
    s.category,
    s.title,
    s.odometer_km,
    s.cost_amount.toFixed(2),
    s.currency,
    s.provider_name ?? '',
    s.was_on_time,
    s.notes ?? '',
  ]);

  return buildCsvDocument(headers, rows);
}

export async function generatePdfReport(
  db: DbClient,
  userId: string,
  vehicleId?: string,
  now: Date = new Date(),
): Promise<Buffer> {
  const { vehicles, evaluatedPlans, services, analytics } = await loadScopedReportData(
    db,
    userId,
    vehicleId,
    now,
  );
  const aliasByVehicle = new Map(vehicles.map((v) => [v.id, v.alias]));

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 44, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc
      .fontSize(20)
      .fillColor('#0f172a')
      .text('AutoCare Preventivo — Reporte de Salud y Costos', { align: 'left' });
    doc
      .fontSize(10)
      .fillColor('#475569')
      .text(
        `Fecha de emisión: ${toUtcDateString(now)} | Vehículos incluidos: ${vehicles.length}`,
      );
    doc.moveDown(1);

    // Vehicles summary
    doc.fontSize(13).fillColor('#0f172a').text('Vehículos en Alcance');
    doc.moveDown(0.3);
    for (const v of vehicles) {
      doc
        .fontSize(10)
        .fillColor('#1e293b')
        .text(
          `• ${v.alias} (${v.make} ${v.model} ${v.year}) — Placa: ${v.license_plate ?? 'N/D'} — Odómetro: ${v.current_odometer_km.toLocaleString('en-US')} km (${v.avg_km_per_day} km/día)`,
        );
    }
    doc.moveDown(1);

    // KPIs
    doc.fontSize(13).fillColor('#0f172a').text('Indicadores Clave (KPIs)');
    doc.moveDown(0.3);
    const { kpis } = analytics;
    doc
      .fontSize(10)
      .fillColor('#1e293b')
      .text(`• Salud Vehicular: ${kpis.health_score_pct}%`)
      .text(`• Gasto Total: $${kpis.total_spent.toFixed(2)} USD`)
      .text(`• Costo por Kilómetro: $${kpis.cost_per_km.toFixed(2)} / km`)
      .text(`• Tasa de Cumplimiento Preventivo: ${kpis.compliance_rate_pct}%`)
      .text(
        `• Semáforo de Planes: ${kpis.ok_count} OK | ${kpis.due_soon_count} Próximos | ${kpis.overdue_count} Vencidos`,
      );
    doc.moveDown(1);

    // Plans Table
    doc.fontSize(13).fillColor('#0f172a').text('Planes Preventivos y Semáforo');
    doc.moveDown(0.3);
    if (evaluatedPlans.length === 0) {
      doc.fontSize(10).fillColor('#64748b').text('Sin planes preventivos registrados.');
    } else {
      for (const plan of evaluatedPlans.slice(0, 30)) {
        const alias = aliasByVehicle.get(plan.vehicle_id) ?? 'Vehículo';
        const dueKmText = plan.next_due_km !== null ? `${plan.next_due_km} km` : 'N/A';
        const dueDateText = plan.projected_due_date ?? plan.next_due_date ?? 'N/A';
        doc
          .fontSize(9.5)
          .fillColor('#1e293b')
          .text(
            `[${plan.status}] ${alias} — ${plan.title} | Próximo km: ${dueKmText} | Fecha est.: ${dueDateText}`,
          );
      }
    }
    doc.moveDown(1);

    // Services & Expenses Table
    doc.fontSize(13).fillColor('#0f172a').text('Historial de Servicios y Gastos');
    doc.moveDown(0.3);
    if (services.length === 0) {
      doc.fontSize(10).fillColor('#64748b').text('Sin servicios ni gastos registrados.');
    } else {
      for (const srv of services.slice(0, 40)) {
        const alias = aliasByVehicle.get(srv.vehicle_id) ?? 'Vehículo';
        const onTimeLabel = srv.was_on_time ? 'A tiempo' : 'Tardío';
        doc
          .fontSize(9.5)
          .fillColor('#1e293b')
          .text(
            `${srv.performed_at} | ${alias} | ${srv.category} | ${srv.title} | ${srv.odometer_km} km | $${srv.cost_amount.toFixed(2)} ${srv.currency} | ${onTimeLabel}`,
          );
      }
    }

    doc.end();
  });
}
