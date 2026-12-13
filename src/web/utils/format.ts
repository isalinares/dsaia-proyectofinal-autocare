import type { FuelType, PlanStatus, ServiceCategory, TriggerType } from '../types.ts';

const CATEGORY_LABELS: Record<string, string> = {
  oil: 'Aceite y filtro',
  tires: 'Llantas y rotación',
  brakes: 'Frenos',
  filters: 'Filtros',
  battery: 'Batería',
  insurance: 'Seguro vehicular',
  registration: 'Placa y revisado',
  fuel: 'Combustible',
  repair: 'Reparación',
  general: 'General',
};

const FUEL_LABELS: Record<FuelType, string> = {
  gasoline: 'Gasolina',
  diesel: 'Diésel',
  hybrid: 'Híbrido',
  electric: 'Eléctrico',
  other: 'Otro',
};

const TRIGGER_LABELS: Record<TriggerType, string> = {
  mileage: 'Por kilometraje',
  date: 'Por fecha fija',
  both: 'Mixto (km o fecha)',
};

export function formatCategory(category: ServiceCategory | string): string {
  return CATEGORY_LABELS[category] ?? category;
}

export function formatFuelType(fuelType: FuelType): string {
  return FUEL_LABELS[fuelType] ?? fuelType;
}

export function formatTriggerType(triggerType: TriggerType): string {
  return TRIGGER_LABELS[triggerType] ?? triggerType;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('es-PA', {
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatKm(km: number): string {
  return `${formatNumber(km)} km`;
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('es-PA', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateShort(dateStr: string | null | undefined): string {
  if (!dateStr) {
    return '—';
  }
  const isoDate = dateStr.slice(0, 10);
  const parts = isoDate.split('-');
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}/${month}/${year}`;
  }
  return dateStr;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getStatusMeta(status: PlanStatus): {
  label: string;
  badgeClass: string;
  dotClass: string;
  borderClass: string;
  barClass: string;
  cardBgClass: string;
} {
  switch (status) {
    case 'OVERDUE':
      return {
        label: 'Vencido',
        badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
        dotClass: 'bg-rose-500',
        borderClass: 'border-rose-200 hover:border-rose-300',
        barClass: 'bg-rose-500',
        cardBgClass: 'bg-rose-50/40',
      };
    case 'DUE_SOON':
      return {
        label: 'Próximo',
        badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
        dotClass: 'bg-amber-500',
        borderClass: 'border-amber-200 hover:border-amber-300',
        barClass: 'bg-amber-500',
        cardBgClass: 'bg-amber-50/40',
      };
    case 'OK':
    default:
      return {
        label: 'Al día',
        badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        dotClass: 'bg-emerald-500',
        borderClass: 'border-slate-200 hover:border-emerald-300',
        barClass: 'bg-emerald-500',
        cardBgClass: 'bg-white',
      };
  }
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('No se pudo leer el archivo.'));
        return;
      }
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Error al leer el comprobante.'));
    reader.readAsDataURL(file);
  });
}
