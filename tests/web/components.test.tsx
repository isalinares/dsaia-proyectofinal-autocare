import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { apiClient, ApiClientError } from '../../src/web/api/client.ts';
import { AssistantPanel } from '../../src/web/components/AssistantPanel.tsx';
import { AuthScreen } from '../../src/web/components/AuthScreen.tsx';
import { KpiGrid } from '../../src/web/components/KpiGrid.tsx';
import { OdometerQuickCard } from '../../src/web/components/OdometerQuickCard.tsx';
import { TrafficLightPlans } from '../../src/web/components/TrafficLightPlans.tsx';
import type { DashboardKpis, MaintenancePlan, Vehicle } from '../../src/web/types.ts';

const mockVehicle: Vehicle = {
  id: '00000000-0000-4000-8000-000000000010',
  user_id: '00000000-0000-4000-8000-000000000001',
  alias: 'Corolla Cross',
  make: 'Toyota',
  model: 'Corolla Cross',
  year: 2023,
  license_plate: 'PA-4821',
  vin: 'JTMAAAA1234567890',
  fuel_type: 'hybrid',
  current_odometer_km: 44650,
  avg_km_per_day: 42.5,
  health_score_pct: 60,
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-12-13T00:00:00Z',
};

const mockPlans: MaintenancePlan[] = [
  {
    id: '00000000-0000-4000-8000-000000000101',
    vehicle_id: mockVehicle.id,
    service_type: 'brake_inspection',
    title: 'Revisión de frenos',
    category: 'brakes',
    trigger_type: 'mileage',
    interval_km: 15000,
    interval_months: null,
    last_service_km: 29500,
    last_service_date: '2026-06-13',
    next_due_km: 44500,
    next_due_date: null,
    projected_due_date: '2026-12-13',
    remaining_km: -150,
    remaining_days: 0,
    warning_km_before: 500,
    warning_days_before: 15,
    status: 'OVERDUE',
    is_active: true,
    notes: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000102',
    vehicle_id: mockVehicle.id,
    service_type: 'oil_change',
    title: 'Cambio de aceite y filtro',
    category: 'oil',
    trigger_type: 'mileage',
    interval_km: 5000,
    interval_months: null,
    last_service_km: 40000,
    last_service_date: '2026-09-13',
    next_due_km: 45000,
    next_due_date: null,
    projected_due_date: '2026-12-22',
    remaining_km: 350,
    remaining_days: 9,
    warning_km_before: 500,
    warning_days_before: 15,
    status: 'DUE_SOON',
    is_active: true,
    notes: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000103',
    vehicle_id: mockVehicle.id,
    service_type: 'tire_rotation',
    title: 'Rotación y balanceo de llantas',
    category: 'tires',
    trigger_type: 'mileage',
    interval_km: 10000,
    interval_months: null,
    last_service_km: 38000,
    last_service_date: '2026-08-13',
    next_due_km: 48000,
    next_due_date: null,
    projected_due_date: '2027-03-01',
    remaining_km: 3350,
    remaining_days: 78,
    warning_km_before: 500,
    warning_days_before: 15,
    status: 'OK',
    is_active: true,
    notes: null,
  },
];

describe('Componentes Web — AuthScreen', () => {
  it('renderiza pestañas Login/Registro y autentica con botón Demo', async () => {
    const loginSpy = vi.spyOn(apiClient.auth, 'login').mockResolvedValue({
      user: {
        id: 'u1',
        email: 'isabella@autocare.local',
        full_name: 'Isabella Linares',
        preferred_unit: 'km',
        created_at: '2026-12-13T00:00:00Z',
      },
      csrfToken: 'csrf-demo',
    });
    const onAuthenticated = vi.fn();

    render(<AuthScreen onAuthenticated={onAuthenticated} />);

    expect(screen.getByText('AutoCare Preventivo')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('tab-register'));
    expect(screen.getByTestId('register-name')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('demo-login-btn'));

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith('isabella@autocare.local', 'AutoCare2026!');
      expect(onAuthenticated).toHaveBeenCalledTimes(1);
    });
  });
});

describe('Componentes Web — OdometerQuickCard', () => {
  it('muestra odómetro actual, permite incremento rápido y activa corrección ante regresión', async () => {
    const onRecord = vi.fn().mockResolvedValueOnce(undefined);
    render(<OdometerQuickCard vehicle={mockVehicle} onRecordOdometer={onRecord} />);

    expect(screen.getByTestId('current-odometer-display')).toHaveTextContent('44,650 km');
    expect(screen.getByTestId('avg-km-day-display')).toHaveTextContent('42.5 km/día');

    fireEvent.click(screen.getByText('+500'));
    expect(screen.getByTestId('odometer-input')).toHaveValue(45150);

    fireEvent.click(screen.getByTestId('odometer-submit'));

    await waitFor(() => {
      expect(onRecord).toHaveBeenCalledWith({ reading_km: 45150 });
      expect(screen.getByTestId('odometer-success')).toBeInTheDocument();
    });

    const onReject = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiClientError(422, 'ODOMETER_REGRESSION', 'La lectura es menor al odómetro actual.'),
      );
    render(<OdometerQuickCard vehicle={mockVehicle} onRecordOdometer={onReject} />);

    const inputs = screen.getAllByTestId('odometer-input');
    const submits = screen.getAllByTestId('odometer-submit');
    const lastInput = inputs[inputs.length - 1]!;
    const lastSubmit = submits[submits.length - 1]!;

    fireEvent.change(lastInput, { target: { value: '44000' } });
    fireEvent.click(lastSubmit);

    await waitFor(() => {
      expect(screen.getByTestId('odometer-error')).toHaveTextContent('menor al odómetro actual');
      expect(screen.getByTestId('odometer-correction-reason')).toBeInTheDocument();
    });
  });
});

describe('Componentes Web — TrafficLightPlans y KpiGrid', () => {
  it('renderiza estados verde/amarillo/rojo, botones de acción y tarjetas KPI', () => {
    const onCompletePlan = vi.fn();
    const onOpenNewPlan = vi.fn();
    const kpis: DashboardKpis = {
      health_score_pct: 53,
      total_spent: 364.75,
      cost_per_km: 0.14,
      compliance_rate_pct: 100,
      active_plans_count: 3,
      overdue_count: 1,
      due_soon_count: 1,
      ok_count: 1,
    };

    render(
      <>
        <KpiGrid kpis={kpis} plans={mockPlans} />
        <TrafficLightPlans
          plans={mockPlans}
          currentOdometerKm={mockVehicle.current_odometer_km}
          onCompletePlan={onCompletePlan}
          onOpenNewPlan={onOpenNewPlan}
        />
      </>,
    );

    expect(screen.getByTestId('kpi-health')).toHaveTextContent('53%');
    expect(screen.getByTestId('kpi-cost-per-km')).toHaveTextContent('$0.14');
    expect(screen.getByTestId('kpi-total-spent')).toHaveTextContent(/(USD\s*|\$)364\.75/);
    expect(screen.getByTestId('kpi-next-due')).toHaveTextContent('Revisión de frenos');

    expect(screen.getByText('1 Al día')).toBeInTheDocument();
    expect(screen.getByText('1 Próximos')).toBeInTheDocument();
    expect(screen.getByText('1 Vencidos')).toBeInTheDocument();

    const firstPlan = mockPlans[0]!;
    expect(screen.getByTestId(`plan-card-${firstPlan.id}`)).toHaveAttribute(
      'data-status',
      'OVERDUE',
    );
    expect(screen.getByTestId(`download-ics-btn-${firstPlan.id}`)).toHaveAttribute(
      'href',
      expect.stringContaining('/calendar.ics'),
    );

    fireEvent.click(screen.getByTestId(`complete-plan-btn-${firstPlan.id}`));
    expect(onCompletePlan).toHaveBeenCalledWith(firstPlan);

    fireEvent.click(screen.getByTestId('new-plan-btn'));
    expect(onOpenNewPlan).toHaveBeenCalledTimes(1);
  });
});

describe('Componentes Web — AssistantPanel', () => {
  it('muestra respuesta segura ante consulta válida y banner de bloqueo ante Prompt Injection', async () => {
    const adviceSpy = vi
      .spyOn(apiClient.assistant, 'advice')
      .mockResolvedValueOnce({
        blocked: false,
        safety_flags: [],
        mode: 'deterministic_rules',
        answer: 'Tu Corolla Cross tiene 1 servicio vencido y 1 próximo.',
        recommendations: [
          {
            plan_id: mockPlans[0]!.id,
            title: 'Revisión de frenos',
            status: 'OVERDUE',
            remaining_km: -150,
            projected_due_date: '2026-12-13',
          },
        ],
      })
      .mockResolvedValueOnce({
        blocked: true,
        safety_flags: ['PROMPT_INJECTION_DETECTED'],
        mode: 'security_guard',
        answer: 'Solicitud bloqueada por política de seguridad.',
        recommendations: [],
      });

    render(<AssistantPanel vehicle={mockVehicle} />);

    fireEvent.click(screen.getByTestId('assistant-chip-upcoming'));
    await waitFor(() => {
      expect(screen.getByTestId('assistant-answer-card')).toHaveTextContent(
        'Tu Corolla Cross tiene 1 servicio vencido',
      );
    });

    fireEvent.click(screen.getByTestId('assistant-injection-test-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('assistant-blocked-banner')).toHaveTextContent(
        'Ataque de Prompt Injection Bloqueado',
      );
      expect(screen.getByTestId('assistant-blocked-banner')).toHaveTextContent(
        'PROMPT_INJECTION_DETECTED',
      );
    });

    expect(adviceSpy).toHaveBeenCalledTimes(2);
  });
});
