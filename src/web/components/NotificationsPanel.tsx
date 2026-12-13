import { BellRing, CheckCheck, RefreshCw } from 'lucide-react';
import type { EvaluateRemindersResponse, NotificationItem } from '../types.ts';
import { formatDateShort } from '../utils/format.ts';

interface NotificationsPanelProps {
  notifications: NotificationItem[];
  lastEvaluation: EvaluateRemindersResponse | null;
  evaluating: boolean;
  onEvaluate: () => void;
}

export function NotificationsPanel({
  notifications,
  lastEvaluation,
  evaluating,
  onEvaluate,
}: NotificationsPanelProps) {
  return (
    <section
      data-testid="notifications-section"
      className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            Bitácora de Recordatorios (`notifications_log`)
          </h3>
          <p className="text-xs text-slate-500">
            Evaluación inteligente con deduplicación estricta por ciclo (`dedup_key`)
          </p>
        </div>

        <button
          type="button"
          data-testid="evaluate-reminders-panel-btn"
          onClick={onEvaluate}
          disabled={evaluating}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold px-3.5 py-2 text-xs transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${evaluating ? 'animate-spin' : ''}`} />
          <span>{evaluating ? 'Evaluando...' : 'Evaluar Recordatorios'}</span>
        </button>
      </div>

      {lastEvaluation && (
        <div
          data-testid="evaluation-summary-banner"
          className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs text-slate-700"
        >
          <CheckCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Planes evaluados: <strong>{lastEvaluation.evaluated_plans}</strong> · Alertas
            nuevas creadas: <strong className="text-emerald-700">{lastEvaluation.alerts_created}</strong>{' '}
            · Deduplicadas (evitadas):{' '}
            <strong className="text-amber-700">{lastEvaluation.alerts_deduplicated}</strong>
          </span>
        </div>
      )}

      {notifications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
          <BellRing className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">
            No hay alertas emitidas todavía
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Pulsa &ldquo;Evaluar Recordatorios&rdquo; para inspeccionar planes próximos o vencidos.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {notifications.map((notif) => {
            const isOverdue = notif.severity === 'OVERDUE';
            return (
              <li
                key={notif.id}
                data-testid={`notification-item-${notif.id}`}
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                  isOverdue
                    ? 'bg-rose-50/50 border-rose-200'
                    : 'bg-amber-50/50 border-amber-200'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        isOverdue
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {isOverdue ? 'VENCIDO' : 'PRÓXIMO'}
                    </span>
                    <span className="text-xs font-bold text-slate-900">{notif.title}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                      canal: {notif.channel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">{notif.message}</p>
                  <p className="text-[11px] font-mono text-slate-400 truncate">
                    dedup_key: {notif.dedup_key}
                  </p>
                </div>

                <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                  {formatDateShort(notif.sent_at)}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
