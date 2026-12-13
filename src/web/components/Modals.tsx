import { useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { ApiClientError } from '../api/client.ts';
import type {
  CompletePlanPayload,
  CreatePlanPayload,
  CreateServicePayload,
  CreateVehiclePayload,
  FuelType,
  MaintenancePlan,
  PlanCategory,
  ServiceCategory,
  TriggerType,
  Vehicle,
} from '../types.ts';
import { fileToBase64, todayIsoDate } from '../utils/format.ts';

function ModalShell({
  title,
  testId,
  onClose,
  children,
}: {
  title: string;
  testId: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid={testId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 max-h-[82vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Create Vehicle Modal                                                       */
/* -------------------------------------------------------------------------- */
export function CreateVehicleModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (payload: CreateVehiclePayload) => Promise<void>;
}) {
  const [alias, setAlias] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2022');
  const [licensePlate, setLicensePlate] = useState('');
  const [fuelType, setFuelType] = useState<FuelType>('gasoline');
  const [odometerKm, setOdometerKm] = useState('0');
  const [seedDefaultPlans, setSeedDefaultPlans] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreate({
        alias: alias.trim(),
        make: make.trim(),
        model: model.trim(),
        year: Number.parseInt(year, 10),
        ...(licensePlate.trim() ? { license_plate: licensePlate.trim() } : {}),
        fuel_type: fuelType,
        current_odometer_km: Number.parseInt(odometerKm, 10) || 0,
        seed_default_plans: seedDefaultPlans,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Error al registrar el vehículo.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title="Nuevo Vehículo" testId="create-vehicle-modal" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Alias *</label>
          <input
            type="text"
            required
            data-testid="vehicle-alias-input"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="Ej. Corolla Diario"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Marca *</label>
            <input
              type="text"
              required
              data-testid="vehicle-make-input"
              value={make}
              onChange={(e) => setMake(e.target.value)}
              placeholder="Toyota"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Modelo *</label>
            <input
              type="text"
              required
              data-testid="vehicle-model-input"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Corolla"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Año *</label>
            <input
              type="number"
              required
              min={1950}
              max={2100}
              data-testid="vehicle-year-input"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Placa</label>
            <input
              type="text"
              data-testid="vehicle-plate-input"
              value={licensePlate}
              onChange={(e) => setLicensePlate(e.target.value)}
              placeholder="PA-1234"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Combustible</label>
            <select
              value={fuelType}
              onChange={(e) => setFuelType(e.target.value as FuelType)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="gasoline">Gasolina</option>
              <option value="diesel">Diésel</option>
              <option value="hybrid">Híbrido</option>
              <option value="electric">Eléctrico</option>
              <option value="other">Otro</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Odómetro inicial (km)
          </label>
          <input
            type="number"
            min={0}
            max={2000000}
            data-testid="vehicle-odometer-input"
            value={odometerKm}
            onChange={(e) => setOdometerKm(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <label className="flex items-start gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 cursor-pointer">
          <input
            type="checkbox"
            checked={seedDefaultPlans}
            onChange={(e) => setSeedDefaultPlans(e.target.checked)}
            className="mt-0.5 rounded text-emerald-600"
          />
          <span>
            Crear automáticamente los <strong>5 planes preventivos estándar</strong> (Aceite 5,000
            km, Llantas 10,000 km, Frenos 15,000 km, Seguro anual y Placa anual).
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            data-testid="create-vehicle-submit"
            className="rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            {submitting ? 'Guardando...' : 'Crear Vehículo'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* -------------------------------------------------------------------------- */
/* Create Plan Modal                                                          */
/* -------------------------------------------------------------------------- */
export function CreatePlanModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (payload: CreatePlanPayload) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [serviceType, setServiceType] = useState('custom_service');
  const [category, setCategory] = useState<PlanCategory>('filters');
  const [triggerType, setTriggerType] = useState<TriggerType>('mileage');
  const [intervalKm, setIntervalKm] = useState('10000');
  const [intervalMonths, setIntervalMonths] = useState('12');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        service_type: serviceType.trim() || category,
        category,
        trigger_type: triggerType,
        ...(triggerType === 'mileage' || triggerType === 'both'
          ? { interval_km: Number.parseInt(intervalKm, 10) || 5000 }
          : {}),
        ...(triggerType === 'date' || triggerType === 'both'
          ? { interval_months: Number.parseInt(intervalMonths, 10) || 12 }
          : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      onClose();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Error al crear el plan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title="Nuevo Plan Preventivo" testId="create-plan-modal" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Título del servicio o trámite *
          </label>
          <input
            type="text"
            required
            data-testid="plan-title-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Cambio de filtro de aire y cabina"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Categoría</label>
            <select
              value={category}
              onChange={(e) => {
                const next = e.target.value as PlanCategory;
                setCategory(next);
                setServiceType(next);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="oil">Aceite y filtro</option>
              <option value="tires">Llantas</option>
              <option value="brakes">Frenos</option>
              <option value="filters">Filtros</option>
              <option value="battery">Batería</option>
              <option value="insurance">Seguro vehicular</option>
              <option value="registration">Placa / Revisado</option>
              <option value="general">General</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tipo de disparo
            </label>
            <select
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value as TriggerType)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="mileage">Por kilometraje</option>
              <option value="date">Por fecha fija</option>
              <option value="both">Mixto (km y fecha)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(triggerType === 'mileage' || triggerType === 'both') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Intervalo (km)
              </label>
              <input
                type="number"
                min={100}
                required
                value={intervalKm}
                onChange={(e) => setIntervalKm(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          {(triggerType === 'date' || triggerType === 'both') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Intervalo (meses)
              </label>
              <input
                type="number"
                min={1}
                required
                value={intervalMonths}
                onChange={(e) => setIntervalMonths(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Notas</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Especificaciones de aceite, taller recomendado..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            data-testid="create-plan-submit"
            className="rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            {submitting ? 'Creando...' : 'Guardar Plan'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* -------------------------------------------------------------------------- */
/* Complete Plan Modal                                                        */
/* -------------------------------------------------------------------------- */
export function CompletePlanModal({
  plan,
  vehicle,
  onClose,
  onComplete,
}: {
  plan: MaintenancePlan;
  vehicle: Vehicle;
  onClose: () => void;
  onComplete: (planId: string, payload: CompletePlanPayload) => Promise<void>;
}) {
  const [performedAt, setPerformedAt] = useState(todayIsoDate());
  const [odometerKm, setOdometerKm] = useState(String(vehicle.current_odometer_km));
  const [costAmount, setCostAmount] = useState('65');
  const [providerName, setProviderName] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onComplete(plan.id, {
        performed_at: performedAt,
        odometer_km: Number.parseInt(odometerKm, 10) || vehicle.current_odometer_km,
        cost_amount: Number.parseFloat(costAmount) || 0,
        currency: 'USD',
        ...(providerName.trim() ? { provider_name: providerName.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Error al registrar el servicio.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title={`Registrar Servicio: ${plan.title}`}
      testId="complete-plan-modal"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
          Al confirmar, se guardará el gasto en el historial y se recalculará automáticamente el
          próximo ciclo preventivo.
        </p>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Fecha realizada *
            </label>
            <input
              type="date"
              required
              data-testid="complete-date-input"
              value={performedAt}
              onChange={(e) => setPerformedAt(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Odómetro (km) *
            </label>
            <input
              type="number"
              required
              min={0}
              data-testid="complete-odometer-input"
              value={odometerKm}
              onChange={(e) => setOdometerKm(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Costo total (USD)
            </label>
            <input
              type="number"
              step="0.01"
              min={0}
              data-testid="complete-cost-input"
              value={costAmount}
              onChange={(e) => setCostAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Taller / Proveedor
            </label>
            <input
              type="text"
              data-testid="complete-provider-input"
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              placeholder="Ej. Taller Central"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Notas</label>
          <textarea
            rows={2}
            data-testid="complete-notes-input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Aceite sintético 5W-30, filtro original..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            data-testid="complete-plan-submit"
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            {submitting ? 'Registrando...' : 'Confirmar y Recalcular'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* -------------------------------------------------------------------------- */
/* Add Direct Expense / Service Modal                                         */
/* -------------------------------------------------------------------------- */
export function AddServiceModal({
  vehicle,
  onClose,
  onCreate,
}: {
  vehicle: Vehicle;
  onClose: () => void;
  onCreate: (payload: CreateServicePayload) => Promise<void>;
}) {
  const [category, setCategory] = useState<ServiceCategory>('repair');
  const [title, setTitle] = useState('');
  const [performedAt, setPerformedAt] = useState(todayIsoDate());
  const [odometerKm, setOdometerKm] = useState(String(vehicle.current_odometer_km));
  const [costAmount, setCostAmount] = useState('0');
  const [providerName, setProviderName] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      let receiptDataBase64: string | undefined;
      let receiptFilename: string | undefined;
      if (receiptFile) {
        receiptDataBase64 = await fileToBase64(receiptFile);
        receiptFilename = receiptFile.name;
      }

      await onCreate({
        category,
        title: title.trim(),
        performed_at: performedAt,
        odometer_km: Number.parseInt(odometerKm, 10) || vehicle.current_odometer_km,
        cost_amount: Number.parseFloat(costAmount) || 0,
        currency: 'USD',
        ...(providerName.trim() ? { provider_name: providerName.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(receiptDataBase64 && receiptFilename
          ? { receipt_data_base64: receiptDataBase64, receipt_filename: receiptFilename }
          : {}),
      });
      onClose();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Error al registrar el gasto.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Registrar Gasto o Servicio Directo"
      testId="add-service-modal"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Categoría *</label>
            <select
              data-testid="service-category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as ServiceCategory)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="oil">Aceite y filtro</option>
              <option value="tires">Llantas</option>
              <option value="brakes">Frenos</option>
              <option value="filters">Filtros</option>
              <option value="battery">Batería</option>
              <option value="insurance">Seguro vehicular</option>
              <option value="registration">Placa / Revisado</option>
              <option value="fuel">Combustible</option>
              <option value="repair">Reparación</option>
              <option value="general">General</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha *</label>
            <input
              type="date"
              required
              value={performedAt}
              onChange={(e) => setPerformedAt(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Descripción / Título *
          </label>
          <input
            type="text"
            required
            data-testid="service-title-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Cambio de 2 neumáticos delanteros"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Odómetro (km)</label>
            <input
              type="number"
              required
              min={0}
              value={odometerKm}
              onChange={(e) => setOdometerKm(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Monto (USD) *</label>
            <input
              type="number"
              step="0.01"
              min={0}
              required
              data-testid="service-cost-input"
              value={costAmount}
              onChange={(e) => setCostAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Proveedor</label>
            <input
              type="text"
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              placeholder="Autocentro"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Comprobante / Factura (opcional)
          </label>
          <input
            type="file"
            accept=".pdf,image/*"
            data-testid="service-receipt-input"
            onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
            className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700 file:font-semibold hover:file:bg-slate-200"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Notas</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            data-testid="service-submit"
            className="rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            {submitting ? 'Guardando...' : 'Guardar Gasto'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
