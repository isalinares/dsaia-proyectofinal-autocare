import { CalendarPlus, CheckCircle, Clock, Plus, Wrench } from 'lucide-react';
import { apiClient } from '../api/client.ts';
import type { MaintenancePlan } from '../types.ts';
import {
  formatCategory,
  formatDateShort,
  formatKm,
  formatTriggerType,
  getStatusMeta,
} from '../utils/format.ts';

interface TrafficLightPlansProps {
  plans: MaintenancePlan[];
  currentOdometerKm: number;
  onCompletePlan: (plan: MaintenancePlan) => void;
  onOpenNewPlan: () => void;
}

function computeProgressPct(plan: MaintenancePlan, currentOdometerKm: number): number {
  if (plan.status === 'OVERDUE') {
    return 100;
  }
  if (
    (plan.trigger_type === 'mileage' || plan.trigger_type === 'both') &&
    plan.next_due_km !== null &&
    plan.interval_km !== null &&
    plan.interval_km > 0
  ) {
    const startKm = plan.last_service_km ?? Math.max(0, plan.next_due_km - plan.interval_km);
    const span = Math.max(1, plan.next_due_km - startKm);
    const done = currentOdometerKm - startKm;
    return Math.min(100, Math.max(6, Math.round((done / span) * 100)));
  }
  if (plan.remaining_days !== null && plan.interval_months !== null && plan.interval_months > 0) {
    const totalDays = plan.interval_months * 30;
    const elapsed = totalDays - plan.remaining_days;
    return Math.min(100, Math.max(6, Math.round((elapsed / totalDays) * 100)));
  }
  return plan.status === 'DUE_SOON' ? 88 : 35;
}

export function TrafficLightPlans({
  plans,
  currentOdometerKm,
  onCompletePlan,
  onOpenNewPlan,
}: TrafficLightPlansProps) {
  const counts = plans.reduce(
    (acc, plan) => {
      if (plan.status === 'OK') acc.ok += 1;
      else if (plan.status === 'DUE_SOON') acc.dueSoon += 1;
      else acc.overdue += 1;
      return acc;
    },
    { ok: 0, dueSoon: 0, overdue: 0 },
  );

  return (
    <section data-testid="traffic-light-section" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Semáforo de Alertas Preventivas</h3>
          <p className="text-xs text-slate-500">
            Verde: Al día · Amarillo: Próximo (&le; 500 km o &le; 15 días) · Rojo: Vencido
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {counts.ok} Al día
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            {counts.dueSoon} Próximos
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            {counts.overdue} Vencidos
          </span>

          <button
            type="button"
            data-testid="new-plan-btn"
            onClick={onOpenNewPlan}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo Plan</span>
          </button>
        </div>
      </div>

      {plans.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Wrench className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">
            Este vehículo aún no tiene planes preventivos
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Crea un plan por kilometraje o por fecha fija para activar el semáforo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {plans.map((plan) => {
            const meta = getStatusMeta(plan.status);
            const progress = computeProgressPct(plan, currentOdometerKm);
            const effectiveDueDate = plan.next_due_date ?? plan.projected_due_date;

            return (
              <article
                key={plan.id}
                data-testid={`plan-card-${plan.id}`}
                data-status={plan.status}
                className={`rounded-2xl border ${meta.borderClass} ${meta.cardBgClass} p-5 shadow-xs transition flex flex-col justify-between gap-4`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {formatCategory(plan.category)} · {formatTriggerType(plan.trigger_type)}
                      </span>
                      <h4 className="text-base font-bold text-slate-900 leading-snug mt-0.5">
                        {plan.title}
                      </h4>
                    </div>

                    <span
                      data-testid={`plan-status-${plan.id}`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border shrink-0 ${meta.badgeClass}`}
                    >
                      <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />
                      {meta.label}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs bg-white/80 rounded-xl border border-slate-200/80 p-3">
                    {plan.next_due_km !== null ? (
                      <div>
                        <p className="text-slate-500">Próximo por km</p>
                        <p className="font-bold text-slate-900 tabular-nums">
                          {formatKm(plan.next_due_km)}
                        </p>
                        <p className="text-[11px] text-slate-600 tabular-nums">
                          {plan.remaining_km !== null
                            ? plan.remaining_km <= 0
                              ? '¡Meta alcanzada!'
                              : `Faltan ${formatKm(plan.remaining_km)}`
                            : '—'}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-slate-500">Frecuencia</p>
                        <p className="font-bold text-slate-900">
                          Cada {plan.interval_months ?? 12} meses
                        </p>
                        <p className="text-[11px] text-slate-600">Regla por fecha fija</p>
                      </div>
                    )}

                    <div>
                      <p className="text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{plan.next_due_date ? 'Vence el' : 'Est. vencimiento'}</span>
                      </p>
                      <p className="font-bold text-slate-900 tabular-nums">
                        {formatDateShort(effectiveDueDate)}
                      </p>
                      <p className="text-[11px] text-slate-600 tabular-nums">
                        {plan.remaining_days !== null
                          ? plan.remaining_days <= 0
                            ? 'Vencido hoy/antes'
                            : `En ${plan.remaining_days} días`
                          : '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid={`complete-plan-btn-${plan.id}`}
                    onClick={() => onCompletePlan(plan)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2 px-3 text-xs transition cursor-pointer"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Marcar realizado</span>
                  </button>

                  <a
                    href={apiClient.plans.calendarUrl(plan.vehicle_id, plan.id)}
                    download={`autocare-plan-${plan.id}.ics`}
                    data-testid={`download-ics-btn-${plan.id}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold py-2 px-3 text-xs transition"
                    title="Agregar recordatorio al calendario (.ics)"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-cyan-600" />
                    <span>Agendar (.ics)</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
