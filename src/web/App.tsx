import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Car,
  CheckCircle2,
  Plus,
  Receipt,
  X,
} from 'lucide-react';
import { apiClient, ApiClientError } from './api/client.ts';
import { AnalyticsDashboard } from './components/AnalyticsDashboard.tsx';
import { AssistantPanel } from './components/AssistantPanel.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { HeaderBar } from './components/HeaderBar.tsx';
import { KpiGrid } from './components/KpiGrid.tsx';
import {
  AddServiceModal,
  CompletePlanModal,
  CreatePlanModal,
  CreateVehicleModal,
} from './components/Modals.tsx';
import { NotificationsPanel } from './components/NotificationsPanel.tsx';
import { OdometerQuickCard } from './components/OdometerQuickCard.tsx';
import { ServicesHistoryPanel } from './components/ServicesHistoryPanel.tsx';
import { TrafficLightPlans } from './components/TrafficLightPlans.tsx';
import type {
  CompletePlanPayload,
  CreatePlanPayload,
  CreateServicePayload,
  CreateVehiclePayload,
  DashboardReport,
  EvaluateRemindersResponse,
  MaintenancePlan,
  NotificationItem,
  OdometerReading,
  ServiceRecord,
  User,
  Vehicle,
} from './types.ts';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type ActiveSection = 'all' | 'plans' | 'analytics' | 'services' | 'notifications' | 'assistant';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [plans, setPlans] = useState<MaintenancePlan[]>([]);
  const [readings, setReadings] = useState<OdometerReading[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [dashboard, setDashboard] = useState<DashboardReport | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastEvaluation, setLastEvaluation] = useState<EvaluateRemindersResponse | null>(null);

  const [loadingVehicleData, setLoadingVehicleData] = useState(false);
  const [evaluatingReminders, setEvaluatingReminders] = useState(false);
  const [activeSection, setActiveSection] = useState<ActiveSection>('all');
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [showNewVehicleModal, setShowNewVehicleModal] = useState(false);
  const [showNewPlanModal, setShowNewPlanModal] = useState(false);
  const [completingPlan, setCompletingPlan] = useState<MaintenancePlan | null>(null);
  const [showAddServiceModal, setShowAddServiceModal] = useState(false);

  // PWA install prompt
  const installPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [canInstallPwa, setCanInstallPwa] = useState(false);

  const notificationsSectionRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      installPromptRef.current = event as BeforeInstallPromptEvent;
      setCanInstallPwa(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwa = async () => {
    const deferred = installPromptRef.current;
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    installPromptRef.current = null;
    setCanInstallPwa(false);
  };

  const loadVehicleDetails = useCallback(async (vehicleId: string) => {
    if (!vehicleId) {
      setPlans([]);
      setReadings([]);
      setServices([]);
      setDashboard(null);
      return;
    }

    setLoadingVehicleData(true);
    try {
      const [detailRes, odometerRes, servicesRes, dashboardRes, notifRes] = await Promise.all([
        apiClient.vehicles.get(vehicleId),
        apiClient.odometer.list(vehicleId),
        apiClient.services.list(vehicleId),
        apiClient.reports.dashboard(vehicleId),
        apiClient.notifications.list({ vehicleId }),
      ]);

      setVehicles((prev) =>
        prev.map((v) =>
          v.id === vehicleId
            ? {
                ...v,
                ...detailRes.vehicle,
                health_score_pct: dashboardRes.kpis.health_score_pct,
              }
            : v,
        ),
      );
      setPlans(detailRes.plans);
      setReadings(odometerRes.readings);
      setServices(servicesRes.services);
      setDashboard(dashboardRes);
      setNotifications(notifRes.notifications);
      setUnreadCount(notifRes.unread_count);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        setUser(null);
      }
    } finally {
      setLoadingVehicleData(false);
    }
  }, []);

  const loadInitialWorkspace = useCallback(async () => {
    try {
      const [vehiclesRes, notifRes] = await Promise.all([
        apiClient.vehicles.list(),
        apiClient.notifications.list(),
      ]);
      setVehicles(vehiclesRes.vehicles);
      setNotifications(notifRes.notifications);
      setUnreadCount(notifRes.unread_count);

      const firstId = vehiclesRes.vehicles[0]?.id ?? '';
      setSelectedVehicleId(firstId);
      if (firstId) {
        await loadVehicleDetails(firstId);
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        setUser(null);
      }
    }
  }, [loadVehicleDetails]);

  useEffect(() => {
    let active = true;
    apiClient.auth
      .me()
      .then(async (res) => {
        if (!active) return;
        setUser(res.user);
        await loadInitialWorkspace();
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setBootstrapping(false);
        }
      });

    return () => {
      active = false;
    };
  }, [loadInitialWorkspace]);

  const handleAuthenticated = async (authenticatedUser: User) => {
    setUser(authenticatedUser);
    await loadInitialWorkspace();
  };

  const handleSelectVehicle = async (vehicleId: string) => {
    setSelectedVehicleId(vehicleId);
    await loadVehicleDetails(vehicleId);
  };

  const handleLogout = async () => {
    try {
      await apiClient.auth.logout();
    } catch {
      // Ignore logout network error and clear local state
    }
    setUser(null);
    setVehicles([]);
    setSelectedVehicleId('');
    setPlans([]);
    setReadings([]);
    setServices([]);
    setDashboard(null);
    setNotifications([]);
    setUnreadCount(0);
    setLastEvaluation(null);
  };

  const handleCreateVehicle = async (payload: CreateVehiclePayload) => {
    const res = await apiClient.vehicles.create(payload);
    setVehicles((prev) => [res.vehicle, ...prev]);
    setSelectedVehicleId(res.vehicle.id);
    await loadVehicleDetails(res.vehicle.id);
    showToast(`Vehículo "${res.vehicle.alias}" creado con ${res.plans.length} planes.`);
  };

  const handleRecordOdometer = async (payload: {
    reading_km: number;
    is_correction?: boolean;
    correction_reason?: string;
  }) => {
    if (!selectedVehicleId) return;
    await apiClient.odometer.record(selectedVehicleId, payload);
    await loadVehicleDetails(selectedVehicleId);
  };

  const handleCreatePlan = async (payload: CreatePlanPayload) => {
    if (!selectedVehicleId) return;
    const res = await apiClient.plans.create(selectedVehicleId, payload);
    await loadVehicleDetails(selectedVehicleId);
    showToast(`Plan "${res.plan.title}" agregado al semáforo preventivo.`);
  };

  const handleCompletePlan = async (planId: string, payload: CompletePlanPayload) => {
    if (!selectedVehicleId) return;
    const res = await apiClient.plans.complete(selectedVehicleId, planId, payload);
    await loadVehicleDetails(selectedVehicleId);
    showToast(`Servicio "${res.plan.title}" completado y próximo ciclo recalculado.`);
  };

  const handleAddService = async (payload: CreateServicePayload) => {
    if (!selectedVehicleId) return;
    const res = await apiClient.services.create(selectedVehicleId, payload);
    await loadVehicleDetails(selectedVehicleId);
    showToast(`Gasto "${res.service.title}" guardado en el historial.`);
  };

  const handleEvaluateReminders = async () => {
    setEvaluatingReminders(true);
    try {
      const res = await apiClient.reminders.evaluate(
        selectedVehicleId ? { vehicleId: selectedVehicleId } : {},
      );
      setLastEvaluation(res);
      const notifRes = await apiClient.notifications.list(
        selectedVehicleId ? { vehicleId: selectedVehicleId } : undefined,
      );
      setNotifications(notifRes.notifications);
      setUnreadCount(notifRes.unread_count);
      showToast(
        `Recordatorios evaluados: ${res.alerts_created} nuevos, ${res.alerts_deduplicated} deduplicados.`,
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        showToast(err.message);
      }
    } finally {
      setEvaluatingReminders(false);
    }
  };

  const handleOpenNotifications = () => {
    if (activeSection !== 'all' && activeSection !== 'notifications') {
      setActiveSection('notifications');
    }
    window.setTimeout(() => {
      notificationsSectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  if (bootstrapping) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 rounded-full border-4 border-emerald-400 border-t-transparent animate-spin" />
        <p className="text-sm text-slate-300 font-medium">Cargando AutoCare Preventivo...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const activeVehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? null;

  const navItems: Array<{ id: ActiveSection; label: string; icon: typeof Activity }> = [
    { id: 'all', label: 'Vista completa', icon: Activity },
    { id: 'plans', label: 'Semáforo', icon: CheckCircle2 },
    { id: 'analytics', label: 'Analítica', icon: BarChart3 },
    { id: 'services', label: 'Gastos y PDF', icon: Receipt },
    { id: 'notifications', label: 'Alertas', icon: Bell },
    { id: 'assistant', label: 'Asistente IA', icon: Bot },
  ];

  const showSection = (section: Exclude<ActiveSection, 'all'>) =>
    activeSection === 'all' || activeSection === section;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <HeaderBar
        user={user}
        vehicles={vehicles}
        selectedVehicleId={selectedVehicleId}
        onSelectVehicle={handleSelectVehicle}
        onOpenNewVehicle={() => setShowNewVehicleModal(true)}
        onEvaluateReminders={handleEvaluateReminders}
        evaluatingReminders={evaluatingReminders}
        unreadNotificationsCount={unreadCount}
        onOpenNotifications={handleOpenNotifications}
        onLogout={handleLogout}
        canInstallPwa={canInstallPwa}
        onInstallPwa={handleInstallPwa}
      />

      {toast && (
        <div
          role="status"
          data-testid="app-toast"
          className="fixed bottom-4 right-4 z-40 max-w-sm rounded-xl bg-slate-900 text-white px-4 py-3 text-xs font-medium shadow-xl border border-slate-700 flex items-center justify-between gap-3"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Cerrar aviso"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {!activeVehicle ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center max-w-xl mx-auto my-8 shadow-xs space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <Car className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              Registra tu primer vehículo para comenzar
            </h2>
            <p className="text-sm text-slate-600">
              Generaremos automáticamente los 5 planes preventivos esenciales (aceite, llantas,
              frenos, seguro y placa) y activaremos tu panel de control.
            </p>
            <button
              type="button"
              data-testid="empty-create-vehicle-btn"
              onClick={() => setShowNewVehicleModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-5 py-2.5 text-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar mi primer vehículo</span>
            </button>
          </div>
        ) : (
          <>
            {/* Quick Navigation Pills */}
            <nav
              aria-label="Secciones del panel"
              className="flex items-center gap-2 overflow-x-auto pb-1"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`nav-tab-${item.id}`}
                    onClick={() => setActiveSection(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Always-visible 1-Click Odometer & KPI Summary */}
            <OdometerQuickCard vehicle={activeVehicle} onRecordOdometer={handleRecordOdometer} />

            <KpiGrid kpis={dashboard?.kpis ?? null} plans={plans} loading={loadingVehicleData} />

            {showSection('plans') && (
              <TrafficLightPlans
                plans={plans}
                currentOdometerKm={activeVehicle.current_odometer_km}
                onCompletePlan={(plan) => setCompletingPlan(plan)}
                onOpenNewPlan={() => setShowNewPlanModal(true)}
              />
            )}

            {showSection('analytics') && (
              <AnalyticsDashboard dashboard={dashboard} readings={readings} />
            )}

            {showSection('services') && (
              <ServicesHistoryPanel
                vehicleId={activeVehicle.id}
                services={services}
                onOpenAddService={() => setShowAddServiceModal(true)}
              />
            )}

            {showSection('notifications') && (
              <div ref={notificationsSectionRef}>
                <NotificationsPanel
                  notifications={notifications}
                  lastEvaluation={lastEvaluation}
                  evaluating={evaluatingReminders}
                  onEvaluate={handleEvaluateReminders}
                />
              </div>
            )}

            {showSection('assistant') && <AssistantPanel vehicle={activeVehicle} />}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-4 text-center text-xs text-slate-500">
        AutoCare Preventivo · Gestión preventiva vehicular, analítica financiera y asistente IA
        seguro
      </footer>

      {showNewVehicleModal && (
        <CreateVehicleModal
          onClose={() => setShowNewVehicleModal(false)}
          onCreate={handleCreateVehicle}
        />
      )}

      {showNewPlanModal && activeVehicle && (
        <CreatePlanModal
          onClose={() => setShowNewPlanModal(false)}
          onCreate={handleCreatePlan}
        />
      )}

      {completingPlan && activeVehicle && (
        <CompletePlanModal
          plan={completingPlan}
          vehicle={activeVehicle}
          onClose={() => setCompletingPlan(null)}
          onComplete={handleCompletePlan}
        />
      )}

      {showAddServiceModal && activeVehicle && (
        <AddServiceModal
          vehicle={activeVehicle}
          onClose={() => setShowAddServiceModal(false)}
          onCreate={handleAddService}
        />
      )}
    </div>
  );
}

export default App;
