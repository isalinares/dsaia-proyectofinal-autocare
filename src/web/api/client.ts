import type {
  AssistantAdviceResponse,
  AuthResponse,
  CompletePlanPayload,
  CreatePlanPayload,
  CreateServicePayload,
  CreateVehiclePayload,
  DashboardReport,
  EvaluateRemindersResponse,
  MaintenancePlan,
  NotificationChannel,
  NotificationItem,
  OdometerReading,
  RecordOdometerPayload,
  ServiceRecord,
  Vehicle,
} from '../types.ts';

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const CSRF_COOKIE_NAME = 'autocare_csrf';
const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

let inMemoryCsrfToken: string | null = null;

export function setCsrfToken(token: string | null): void {
  inMemoryCsrfToken = token;
}

export function getCsrfToken(): string | null {
  if (typeof document !== 'undefined') {
    const cookies = document.cookie ? document.cookie.split(';') : [];
    for (const rawCookie of cookies) {
      const trimmed = rawCookie.trim();
      if (trimmed.startsWith(`${CSRF_COOKIE_NAME}=`)) {
        const value = trimmed.slice(CSRF_COOKIE_NAME.length + 1);
        if (value) {
          return decodeURIComponent(value);
        }
      }
    }
  }
  return inMemoryCsrfToken;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);

  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (MUTATING_METHODS.has(method)) {
    const csrf = getCsrfToken();
    if (csrf) {
      headers.set('X-CSRF-Token', csrf);
    }
  }

  const response = await fetch(`/api/v1${path}`, {
    ...init,
    method,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let code = 'HTTP_ERROR';
    let message = `Error ${response.status} al comunicarse con AutoCare API.`;
    let details: unknown;

    try {
      const payload = (await response.json()) as {
        error?: { code?: string; message?: string; details?: unknown };
      };
      if (payload.error) {
        code = payload.error.code ?? code;
        message = payload.error.message ?? message;
        details = payload.error.details;
      }
    } catch {
      // Non-JSON error body
    }

    throw new ApiClientError(response.status, code, message, details);
  }

  return (await response.json()) as T;
}

export const apiClient = {
  health: () =>
    request<{
      status: string;
      service: string;
      dbDriver: string;
      dbConnected: boolean;
      notificationMode: string;
      timestamp: string;
    }>('/health'),

  auth: {
    me: async (): Promise<AuthResponse> => {
      const data = await request<AuthResponse>('/auth/me');
      setCsrfToken(data.csrfToken);
      return data;
    },
    login: async (email: string, password: string): Promise<AuthResponse> => {
      const data = await request<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setCsrfToken(data.csrfToken);
      return data;
    },
    register: async (payload: {
      email: string;
      full_name: string;
      password: string;
    }): Promise<AuthResponse> => {
      const data = await request<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setCsrfToken(data.csrfToken);
      return data;
    },
    logout: async (): Promise<{ ok: boolean }> => {
      const data = await request<{ ok: boolean }>('/auth/logout', {
        method: 'POST',
      });
      setCsrfToken(null);
      return data;
    },
  },

  vehicles: {
    list: () => request<{ vehicles: Vehicle[] }>('/vehicles'),
    get: (id: string) =>
      request<{
        vehicle: Vehicle;
        plans: MaintenancePlan[];
        recent_readings: OdometerReading[];
      }>(`/vehicles/${encodeURIComponent(id)}`),
    create: (payload: CreateVehiclePayload) =>
      request<{ vehicle: Vehicle; plans: MaintenancePlan[] }>('/vehicles', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: string, payload: Partial<CreateVehiclePayload>) =>
      request<{ vehicle: Vehicle }>(`/vehicles/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    remove: (id: string) =>
      request<{ deleted: boolean; id: string }>(`/vehicles/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  odometer: {
    list: (vehicleId: string) =>
      request<{
        vehicle_id: string;
        current_odometer_km: number;
        avg_km_per_day: number;
        readings: OdometerReading[];
      }>(`/vehicles/${encodeURIComponent(vehicleId)}/odometer`),
    record: (vehicleId: string, payload: RecordOdometerPayload) =>
      request<{
        reading: OdometerReading;
        vehicle: Vehicle;
        plans: MaintenancePlan[];
      }>(`/vehicles/${encodeURIComponent(vehicleId)}/odometer`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },

  plans: {
    list: (vehicleId: string) =>
      request<{ plans: MaintenancePlan[] }>(`/vehicles/${encodeURIComponent(vehicleId)}/plans`),
    create: (vehicleId: string, payload: CreatePlanPayload) =>
      request<{ plan: MaintenancePlan }>(`/vehicles/${encodeURIComponent(vehicleId)}/plans`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    complete: (vehicleId: string, planId: string, payload: CompletePlanPayload) =>
      request<{ plan: MaintenancePlan; service: ServiceRecord; vehicle: Vehicle }>(
        `/vehicles/${encodeURIComponent(vehicleId)}/plans/${encodeURIComponent(planId)}/complete`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      ),
    calendarUrl: (vehicleId: string, planId: string) =>
      `/api/v1/vehicles/${encodeURIComponent(vehicleId)}/plans/${encodeURIComponent(planId)}/calendar.ics`,
  },

  services: {
    list: (vehicleId: string) =>
      request<{ services: ServiceRecord[] }>(
        `/vehicles/${encodeURIComponent(vehicleId)}/services`,
      ),
    create: (vehicleId: string, payload: CreateServicePayload) =>
      request<{ service: ServiceRecord }>(
        `/vehicles/${encodeURIComponent(vehicleId)}/services`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      ),
  },

  reminders: {
    evaluate: (payload?: { vehicleId?: string; channel?: NotificationChannel }) =>
      request<EvaluateRemindersResponse>('/reminders/evaluate', {
        method: 'POST',
        body: JSON.stringify(payload ?? {}),
      }),
  },

  notifications: {
    list: (params?: { vehicleId?: string; unreadOnly?: boolean }) => {
      const search = new URLSearchParams();
      if (params?.vehicleId) {
        search.set('vehicleId', params.vehicleId);
      }
      if (params?.unreadOnly !== undefined) {
        search.set('unreadOnly', String(params.unreadOnly));
      }
      const query = search.toString();
      return request<{ notifications: NotificationItem[]; unread_count: number }>(
        `/notifications${query ? `?${query}` : ''}`,
      );
    },
  },

  reports: {
    dashboard: (vehicleId?: string) => {
      const query = vehicleId ? `?vehicleId=${encodeURIComponent(vehicleId)}` : '';
      return request<DashboardReport>(`/reports/dashboard${query}`);
    },
    csvUrl: (vehicleId?: string) =>
      `/api/v1/reports/export.csv${vehicleId ? `?vehicleId=${encodeURIComponent(vehicleId)}` : ''}`,
    pdfUrl: (vehicleId?: string) =>
      `/api/v1/reports/export.pdf${vehicleId ? `?vehicleId=${encodeURIComponent(vehicleId)}` : ''}`,
  },

  assistant: {
    advice: (vehicleId: string, question: string) =>
      request<AssistantAdviceResponse>('/assistant/advice', {
        method: 'POST',
        body: JSON.stringify({ vehicleId, question }),
      }),
  },
};
