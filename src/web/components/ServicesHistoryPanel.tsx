import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Plus,
  Receipt,
  Search,
  XCircle,
} from 'lucide-react';
import { apiClient } from '../api/client.ts';
import type { ServiceRecord } from '../types.ts';
import {
  formatCategory,
  formatCurrency,
  formatDateShort,
  formatKm,
} from '../utils/format.ts';

interface ServicesHistoryPanelProps {
  vehicleId: string;
  services: ServiceRecord[];
  onOpenAddService: () => void;
}

export function ServicesHistoryPanel({
  vehicleId,
  services,
  onOpenAddService,
}: ServicesHistoryPanelProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const categories = useMemo(() => {
    const unique = new Set(services.map((s) => s.category));
    return Array.from(unique);
  }, [services]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return services.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        item.title.toLowerCase().includes(q) ||
        (item.provider_name ?? '').toLowerCase().includes(q) ||
        (item.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [services, searchTerm, categoryFilter]);

  return (
    <section
      data-testid="services-history-section"
      className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            Historial de Servicios, Gastos y Reportes
          </h3>
          <p className="text-xs text-slate-500">
            Registro auditable de mantenimientos, facturas y exportación oficial PDF / CSV
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={apiClient.reports.csvUrl(vehicleId || undefined)}
            download="autocare-report.csv"
            data-testid="export-csv-btn"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2 text-xs font-semibold transition"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Exportar CSV</span>
          </a>

          <a
            href={apiClient.reports.pdfUrl(vehicleId || undefined)}
            download="autocare-report.pdf"
            data-testid="export-pdf-btn"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2 text-xs font-semibold transition"
          >
            <FileText className="w-4 h-4 text-rose-600" />
            <span>Descargar Informe PDF</span>
          </a>

          <button
            type="button"
            data-testid="add-service-btn"
            onClick={onOpenAddService}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Registrar Gasto/Servicio</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por servicio, taller o nota..."
            className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <select
          aria-label="Filtrar por categoría"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="sm:w-56 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="all">Todas las categorías</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {formatCategory(cat)}
            </option>
          ))}
        </select>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
          <Receipt className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">
            No se encontraron servicios o gastos
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Completa un plan preventivo o registra un gasto directo para ver el historial aquí.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Fecha</th>
                <th className="py-2.5 pr-4 font-semibold">Servicio / Concepto</th>
                <th className="py-2.5 pr-4 font-semibold">Categoría</th>
                <th className="py-2.5 pr-4 font-semibold">Odómetro</th>
                <th className="py-2.5 pr-4 font-semibold">Proveedor</th>
                <th className="py-2.5 pr-4 font-semibold">Cumplimiento</th>
                <th className="py-2.5 pr-4 font-semibold text-right">Monto</th>
                <th className="py-2.5 font-semibold text-right">Comprobante</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id} data-testid={`service-row-${item.id}`} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 whitespace-nowrap text-slate-600 tabular-nums text-xs">
                    {formatDateShort(item.performed_at)}
                  </td>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-slate-900">{item.title}</p>
                    {item.notes && <p className="text-xs text-slate-500 truncate max-w-xs">{item.notes}</p>}
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium">
                      {formatCategory(item.category)}
                    </span>
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap tabular-nums text-slate-700 text-xs">
                    {formatKm(item.odometer_km)}
                  </td>
                  <td className="py-3 pr-4 text-slate-600 text-xs">
                    {item.provider_name ?? '—'}
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    {item.was_on_time ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />A tiempo
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-700 text-xs font-semibold">
                        <XCircle className="w-3.5 h-3.5" />
                        Tardío
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap text-right font-bold tabular-nums text-slate-900">
                    {formatCurrency(item.cost_amount, item.currency)}
                  </td>
                  <td className="py-3 whitespace-nowrap text-right text-xs">
                    {item.receipt_url ? (
                      <a
                        href={item.receipt_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-cyan-700 hover:text-cyan-900 font-medium"
                      >
                        <span>{item.receipt_filename ?? 'Ver'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
