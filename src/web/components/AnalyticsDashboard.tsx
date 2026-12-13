import { BarChart3, PieChart as PieChartIcon, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardReport, OdometerReading } from '../types.ts';
import { formatCategory, formatCurrency, formatDateShort, formatKm } from '../utils/format.ts';

interface AnalyticsDashboardProps {
  dashboard: DashboardReport | null;
  readings: OdometerReading[];
}

const CHART_COLORS = [
  '#10b981',
  '#06b6d4',
  '#6366f1',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#64748b',
];

export function AnalyticsDashboard({ dashboard, readings }: AnalyticsDashboardProps) {
  const monthlyData = dashboard?.monthly_spend ?? [];
  const categoryData = (dashboard?.spend_by_category ?? []).map((item) => ({
    ...item,
    label: formatCategory(item.category),
  }));

  const odometerSeries = [...readings]
    .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime())
    .map((reading) => ({
      date: formatDateShort(reading.recorded_at),
      reading_km: reading.reading_km,
      source: reading.source,
    }));

  return (
    <section data-testid="analytics-dashboard" className="space-y-4">
      <div>
        <h3 className="text-lg font-bold text-slate-900">Analítica Visual de Salud y Costos</h3>
        <p className="text-xs text-slate-500">
          Distribución de gastos mensuales, categorías y evolución histórica del kilometraje
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Monthly Spend BarChart */}
        <div
          data-testid="chart-monthly-spend"
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Gasto Mensual</h4>
              <p className="text-xs text-slate-500">Inversión acumulada por mes (USD)</p>
            </div>
            <BarChart3 className="w-5 h-5 text-emerald-600" />
          </div>

          {monthlyData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
              Aún no hay gastos registrados para graficar por mes.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer
                width="100%"
                height="100%"
                initialDimension={{ width: 420, height: 240 }}
              >
                <BarChart data={monthlyData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value ?? 0))}
                    labelStyle={{ fontWeight: 700, color: '#0f172a' }}
                  />
                  <Bar
                    dataKey="amount"
                    name="Gasto"
                    fill="#10b981"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Spend by Category PieChart */}
        <div
          data-testid="chart-category-spend"
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Gasto por Categoría</h4>
              <p className="text-xs text-slate-500">Proporción por tipo de servicio o trámite</p>
            </div>
            <PieChartIcon className="w-5 h-5 text-cyan-600" />
          </div>

          {categoryData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
              Registra un servicio o gasto para visualizar la distribución por categoría.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer
                width="100%"
                height="100%"
                initialDimension={{ width: 420, height: 240 }}
              >
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="amount"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {categoryData.map((entry, idx) => (
                      <Cell
                        key={entry.category}
                        fill={CHART_COLORS[idx % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0))} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Odometer Evolution AreaChart */}
      <div
        data-testid="chart-odometer-evolution"
        className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Evolución del Odómetro</h4>
            <p className="text-xs text-slate-500">
              Serie histórica de lecturas registradas para el vehículo actual
            </p>
          </div>
          <TrendingUp className="w-5 h-5 text-indigo-600" />
        </div>

        {odometerSeries.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
            Sin lecturas de odómetro registradas todavía.
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 640, height: 224 }}
            >
              <AreaChart data={odometerSeries} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="odometerFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip formatter={(value) => formatKm(Number(value ?? 0))} />
                <Area
                  type="monotone"
                  dataKey="reading_km"
                  name="Kilometraje"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  fill="url(#odometerFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
