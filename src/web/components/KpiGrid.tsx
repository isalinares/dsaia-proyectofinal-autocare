import { CalendarClock, DollarSign, HeartPulse, Route } from 'lucide-react';
import type { DashboardKpis, MaintenancePlan } from '../types.ts';
import { formatCurrency, formatDateShort, formatKm, getStatusMeta } from '../utils/format.ts';

interface KpiGridProps {
  kpis: DashboardKpis | null;
  plans: MaintenancePlan[];
  loading?: boolean;
}

function getNextCriticalPlan(plans: MaintenancePlan[]): MaintenancePlan | null {
  const active = plans.filter((p) => p.is_active);
  if (active.length === 0) {
    return null;
  }
  const priority: Record<string, number> = { OVERDUE: 0, DUE_SOON: 1, OK: 2 };
  const sorted = [...active].sort((a, b) => {
    const pDiff = (priority[a.status] ?? 2) - (priority[b.status] ?? 2);
    if (pDiff !== 0) {
      return pDiff;
    }
    const daysA = a.remaining_days ?? 9999;
    const daysB = b.remaining_days ?? 9999;
    return daysA - daysB;
  });
  return sorted[0] ?? null;
}

export function KpiGrid({ kpis, plans, loading }: KpiGridProps) {
  const health = kpis?.health_score_pct ?? 100;
  const totalSpent = kpis?.total_spent ?? 0;
  const costPerKm = kpis?.cost_per_km ?? 0;
  const compliance = kpis?.compliance_rate_pct ?? 100;
  const nextCritical = getNextCriticalPlan(plans);
  const criticalMeta = nextCritical ? getStatusMeta(nextCritical.status) : null;

  return (
    <section
      aria-label="Indicadores clave de salud y costos"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      {/* KPI 1: Salud Preventiva */}
      <div
        data-testid="kpi-health"
        className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Salud Preventiva
          </span>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <HeartPulse className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3">
          <p className="text-3xl font-extrabold tabular-nums text-slate-900">
            {loading && !kpis ? '—' : `${health}%`}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Cumplimiento a tiempo:{' '}
            <span className="font-semibold text-slate-700 tabular-nums">{compliance}%</span>
          </p>
        </div>
      </div>

      {/* KPI 2: Costo por Kilómetro */}
      <div
        data-testid="kpi-cost-per-km"
        className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Costo por Kilómetro
          </span>
          <div className="w-9 h-9 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center">
            <Route className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3">
          <p className="text-3xl font-extrabold tabular-nums text-slate-900">
            {loading && !kpis ? '—' : `$${costPerKm.toFixed(2)}`}
            <span className="text-sm font-medium text-slate-400 ml-1">/ km</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">Basado en historial de odómetro y gastos</p>
        </div>
      </div>

      {/* KPI 3: Gasto Total Acumulado */}
      <div
        data-testid="kpi-total-spent"
        className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Gasto Total Acumulado
          </span>
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3">
          <p className="text-3xl font-extrabold tabular-nums text-slate-900">
            {loading && !kpis ? '—' : formatCurrency(totalSpent)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Planes activos:{' '}
            <span className="font-semibold text-slate-700 tabular-nums">
              {kpis?.active_plans_count ?? plans.length}
            </span>
          </p>
        </div>
      </div>

      {/* KPI 4: Próximo Servicio Crítico */}
      <div
        data-testid="kpi-next-due"
        className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Próximo Servicio Crítico
          </span>
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <CalendarClock className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3">
          {nextCritical && criticalMeta ? (
            <>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${criticalMeta.badgeClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${criticalMeta.dotClass}`} />
                  {criticalMeta.label}
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  {formatDateShort(nextCritical.next_due_date ?? nextCritical.projected_due_date)}
                </span>
              </div>
              <p className="text-sm font-bold text-slate-900 mt-1.5 truncate">
                {nextCritical.title}
              </p>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {nextCritical.remaining_km !== null
                  ? nextCritical.remaining_km <= 0
                    ? 'Kilometraje alcanzado'
                    : `En ${formatKm(nextCritical.remaining_km)}`
                  : nextCritical.remaining_days !== null
                    ? nextCritical.remaining_days <= 0
                      ? 'Fecha vencida'
                      : `En ${nextCritical.remaining_days} días`
                    : 'Programado'}
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-500">Sin planes activos configurados</p>
          )}
        </div>
      </div>
    </section>
  );
}
