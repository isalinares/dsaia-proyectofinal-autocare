import {
  Bell,
  Car,
  Download,
  FileSpreadsheet,
  FileText,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { apiClient } from '../api/client.ts';
import type { User, Vehicle } from '../types.ts';

interface HeaderBarProps {
  user: User;
  vehicles: Vehicle[];
  selectedVehicleId: string;
  onSelectVehicle: (vehicleId: string) => void;
  onOpenNewVehicle: () => void;
  onEvaluateReminders: () => void;
  evaluatingReminders: boolean;
  unreadNotificationsCount: number;
  onOpenNotifications: () => void;
  onLogout: () => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

export function HeaderBar({
  user,
  vehicles,
  selectedVehicleId,
  onSelectVehicle,
  onOpenNewVehicle,
  onEvaluateReminders,
  evaluatingReminders,
  unreadNotificationsCount,
  onOpenNotifications,
  onLogout,
  canInstallPwa,
  onInstallPwa,
}: HeaderBarProps) {
  const activeVehicle = vehicles.find((v) => v.id === selectedVehicleId);
  const healthPct = activeVehicle?.health_score_pct;

  const healthColorClass =
    healthPct === undefined
      ? 'bg-slate-100 text-slate-700 border-slate-200'
      : healthPct >= 80
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : healthPct >= 50
          ? 'bg-amber-50 text-amber-700 border-amber-200'
          : 'bg-rose-50 text-rose-700 border-rose-200';

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Top Row: Brand & User Actions */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0">
              <Car className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 tracking-tight truncate">
                  AutoCare Preventivo
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <ShieldCheck className="w-3 h-3" />
                  PWA
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                Hola, <span className="font-medium text-slate-700">{user.full_name}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              data-testid="notifications-bell-mobile-btn"
              onClick={onOpenNotifications}
              aria-label="Ver notificaciones"
              className="relative p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Cerrar sesión"
              className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Vehicle Selector & Global Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 flex-1 sm:flex-initial min-w-[200px]">
            <select
              aria-label="Seleccionar vehículo"
              data-testid="vehicle-selector"
              value={selectedVehicleId}
              onChange={(e) => onSelectVehicle(e.target.value)}
              disabled={vehicles.length === 0}
              className="w-full sm:w-56 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {vehicles.length === 0 ? (
                <option value="">Sin vehículos registrados</option>
              ) : (
                vehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.alias} ({vehicle.make} {vehicle.year})
                  </option>
                ))
              )}
            </select>

            {healthPct !== undefined && (
              <span
                data-testid="header-health-badge"
                title="Salud preventiva del vehículo seleccionado"
                className={`hidden sm:inline-flex items-center px-2.5 py-1.5 rounded-xl border text-xs font-bold tabular-nums shrink-0 ${healthColorClass}`}
              >
                Salud {healthPct}%
              </span>
            )}
          </div>

          <button
            type="button"
            data-testid="new-vehicle-btn"
            onClick={onOpenNewVehicle}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3 py-2 text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo Vehículo</span>
          </button>

          <button
            type="button"
            data-testid="evaluate-reminders-btn"
            onClick={onEvaluateReminders}
            disabled={evaluatingReminders || vehicles.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-900 px-3 py-2 text-xs font-semibold transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${evaluatingReminders ? 'animate-spin' : ''}`} />
            <span>Evaluar Recordatorios</span>
          </button>

          <div className="hidden sm:flex items-center gap-1.5">
            <a
              href={apiClient.reports.csvUrl(selectedVehicleId || undefined)}
              download="autocare-report.csv"
              data-testid="header-export-csv"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-2 text-xs font-medium transition"
              title="Descargar historial en CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>CSV</span>
            </a>
            <a
              href={apiClient.reports.pdfUrl(selectedVehicleId || undefined)}
              download="autocare-report.pdf"
              data-testid="header-export-pdf"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-2 text-xs font-medium transition"
              title="Descargar informe en PDF"
            >
              <FileText className="w-3.5 h-3.5 text-rose-600" />
              <span>PDF</span>
            </a>
          </div>

          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-2.5 py-2 text-xs font-semibold transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Instalar App</span>
            </button>
          )}

          <div className="hidden lg:flex items-center gap-2 pl-1 border-l border-slate-200">
            <button
              type="button"
              data-testid="notifications-bell-btn"
              onClick={onOpenNotifications}
              aria-label="Abrir centro de notificaciones"
              className="relative p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span
                  data-testid="notifications-unread-badge"
                  className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center"
                >
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="logout-btn"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-2 text-xs font-semibold transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
