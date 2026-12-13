import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Gauge, TrendingUp } from 'lucide-react';
import { ApiClientError } from '../api/client.ts';
import type { Vehicle } from '../types.ts';
import { formatFuelType, formatKm } from '../utils/format.ts';

interface OdometerQuickCardProps {
  vehicle: Vehicle;
  onRecordOdometer: (payload: {
    reading_km: number;
    is_correction?: boolean;
    correction_reason?: string;
  }) => Promise<void>;
}

export function OdometerQuickCard({ vehicle, onRecordOdometer }: OdometerQuickCardProps) {
  const [readingInput, setReadingInput] = useState<string>(String(vehicle.current_odometer_km));
  const [isCorrection, setIsCorrection] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setReadingInput(String(vehicle.current_odometer_km));
    setIsCorrection(false);
    setCorrectionReason('');
    setError(null);
  }, [vehicle.id, vehicle.current_odometer_km]);

  useEffect(() => {
    setSuccessMsg(null);
  }, [vehicle.id]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const parsed = Number.parseInt(readingInput, 10);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 2_000_000) {
      setError('Ingresa un kilometraje entero válido entre 0 y 2,000,000 km.');
      return;
    }

    if (isCorrection && correctionReason.trim().length < 5) {
      setError('Para corregir el odómetro debes indicar un motivo (mínimo 5 caracteres).');
      return;
    }

    setSubmitting(true);
    try {
      await onRecordOdometer({
        reading_km: parsed,
        ...(isCorrection
          ? { is_correction: true, correction_reason: correctionReason.trim() }
          : {}),
      });
      setIsCorrection(false);
      setCorrectionReason('');
      setSuccessMsg(`Odómetro actualizado a ${formatKm(parsed)} y semáforo recalculado.`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === 'ODOMETER_REGRESSION') {
          setIsCorrection(true);
        }
        setError(err.message);
      } else {
        setError('No se pudo registrar la lectura del odómetro.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const applyQuickBump = (delta: number) => {
    const base = Number.parseInt(readingInput, 10);
    const current = Number.isNaN(base) ? vehicle.current_odometer_km : base;
    setReadingInput(String(current + delta));
    setError(null);
    setSuccessMsg(null);
  };

  return (
    <section
      data-testid="odometer-quick-card"
      className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white p-5 sm:p-6 shadow-lg border border-slate-800"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        {/* Vehicle Overview */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
              <Gauge className="w-3.5 h-3.5" />
              Acción rápida en 1 clic
            </span>
            {vehicle.license_plate && (
              <span className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-200 text-xs font-mono">
                Placa: {vehicle.license_plate}
              </span>
            )}
            <span className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-300 text-xs">
              {formatFuelType(vehicle.fuel_type)}
            </span>
          </div>

          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              {vehicle.alias}{' '}
              <span className="font-normal text-slate-300 text-base sm:text-lg">
                · {vehicle.make} {vehicle.model} {vehicle.year}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Odómetro actual</p>
              <p
                data-testid="current-odometer-display"
                className="text-2xl sm:text-3xl font-extrabold tabular-nums text-emerald-400"
              >
                {formatKm(vehicle.current_odometer_km)}
              </p>
            </div>
            <div className="h-9 w-px bg-slate-700 hidden sm:block" />
            <div>
              <p className="text-[11px] uppercase tracking-wider text-slate-400">
                Ritmo de conducción
              </p>
              <p
                data-testid="avg-km-day-display"
                className="text-base sm:text-lg font-semibold tabular-nums text-cyan-300 flex items-center gap-1.5"
              >
                <TrendingUp className="w-4 h-4" />
                {Number(vehicle.avg_km_per_day).toFixed(1)} km/día
              </p>
            </div>
          </div>
        </div>

        {/* 1-Click Form */}
        <form onSubmit={handleSubmit} className="w-full lg:w-[460px] space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <label htmlFor="quick-odometer-input" className="sr-only">
                Nuevo kilometraje
              </label>
              <input
                id="quick-odometer-input"
                data-testid="odometer-input"
                type="number"
                min={0}
                max={2000000}
                step={1}
                required
                value={readingInput}
                onChange={(e) => setReadingInput(e.target.value)}
                className="w-full rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 pr-12 text-white placeholder:text-slate-400 text-base font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-400"
                placeholder="Ej. 45700"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                km
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              data-testid="odometer-submit"
              className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold px-5 py-2.5 text-sm transition shadow-lg shadow-emerald-500/20 whitespace-nowrap cursor-pointer"
            >
              {submitting ? 'Guardando...' : 'Actualizar Odómetro'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">Atajos:</span>
              {[100, 500, 1000].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => applyQuickBump(delta)}
                  className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-medium tabular-nums transition cursor-pointer"
                >
                  +{delta}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                data-testid="odometer-correction-checkbox"
                checked={isCorrection}
                onChange={(e) => setIsCorrection(e.target.checked)}
                className="rounded border-slate-500 text-emerald-500 focus:ring-emerald-400"
              />
              <span>Es corrección</span>
            </label>
          </div>

          {isCorrection && (
            <div>
              <input
                type="text"
                data-testid="odometer-correction-reason"
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                placeholder="Motivo de la corrección (mín. 5 caracteres)..."
                className="w-full rounded-xl bg-amber-950/50 border border-amber-400/50 px-3 py-2 text-xs text-amber-100 placeholder:text-amber-300/70 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              data-testid="odometer-error"
              className="flex items-start gap-2 rounded-xl bg-rose-500/20 border border-rose-400/40 px-3 py-2 text-xs text-rose-100"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-300 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div
              data-testid="odometer-success"
              className="flex items-center gap-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3 py-2 text-xs text-emerald-100"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
              <span>{successMsg}</span>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
