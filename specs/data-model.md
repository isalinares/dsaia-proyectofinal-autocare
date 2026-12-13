# Modelo de Datos Relacional (`specs/data-model.md`)

> **Proyecto:** AutoCare Preventivo  
> **Motor:** PostgreSQL 17 / PGlite (dialecto 100% PostgreSQL)  
> **Alineación:** 5 áreas conceptuales del diagrama de Fase 2 materializadas en 6 tablas normalizadas.

---

## 1. Mapeo de las 5 Áreas Arquitectónicas a Tablas SQL

| Área del Diagrama (Fase 2) | Tablas SQL | Responsabilidad Principal |
| :--- | :--- | :--- |
| **`usuarios_y_vehiculos`** | `users`, `vehicles` | Identidad, credenciales Argon2id, propiedad multi-tenant y ficha técnica del vehículo con odómetro actual y ritmo diario promedio. |
| **`lecturas_odometro`** | `odometer_readings` | Serie temporal monotónica de kilometraje con soporte auditable de correcciones (`is_correction`, `correction_reason`). |
| **`planes_mantenimiento`** | `maintenance_plans` | Reglas preventivas por kilometraje (`mileage`), fecha (`date`) o ambos (`both`), umbrales de alerta y estado semáforo calculado. |
| **`servicios_y_gastos`** | `services_and_expenses` | Historial de servicios completados y gastos directos, cumplimiento a tiempo (`was_on_time`) y referencia a comprobantes. |
| **`notificaciones_log`** | `notifications_log` | Bitácora de recordatorios preventivos con clave única `dedup_key` para garantizar cero duplicados por ciclo/severidad. |

---

## 2. Diagrama Entidad-Relación (Mermaid)

```mermaid
erDiagram
    USERS ||--o{ VEHICLES : "owns"
    USERS ||--o{ ODOMETER_READINGS : "records"
    USERS ||--o{ MAINTENANCE_PLANS : "manages"
    USERS ||--o{ SERVICES_AND_EXPENSES : "logs"
    USERS ||--o{ NOTIFICATIONS_LOG : "receives"

    VEHICLES ||--o{ ODOMETER_READINGS : "has_readings"
    VEHICLES ||--o{ MAINTENANCE_PLANS : "has_plans"
    VEHICLES ||--o{ SERVICES_AND_EXPENSES : "has_services"
    VEHICLES ||--o{ NOTIFICATIONS_LOG : "generates_alerts"

    MAINTENANCE_PLANS ||--o{ SERVICES_AND_EXPENSES : "fulfilled_by"
    MAINTENANCE_PLANS ||--o{ NOTIFICATIONS_LOG : "triggers"

    USERS {
        uuid id PK
        text email UK
        text full_name
        text password_hash
        text preferred_unit
        timestamptz created_at
        timestamptz updated_at
    }

    VEHICLES {
        uuid id PK
        uuid user_id FK
        text alias
        text make
        text model
        integer year
        text license_plate
        text vin
        text fuel_type
        integer current_odometer_km
        numeric avg_km_per_day
        timestamptz created_at
        timestamptz updated_at
    }

    ODOMETER_READINGS {
        uuid id PK
        uuid vehicle_id FK
        uuid user_id FK
        integer reading_km
        timestamptz recorded_at
        boolean is_correction
        text correction_reason
        text source
        timestamptz created_at
    }

    MAINTENANCE_PLANS {
        uuid id PK
        uuid vehicle_id FK
        uuid user_id FK
        text service_type
        text title
        text category
        text trigger_type
        integer interval_km
        integer interval_months
        integer last_service_km
        date last_service_date
        integer next_due_km
        date next_due_date
        integer warning_km_before
        integer warning_days_before
        text status
        boolean is_active
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    SERVICES_AND_EXPENSES {
        uuid id PK
        uuid vehicle_id FK
        uuid user_id FK
        uuid plan_id FK
        text category
        text title
        date performed_at
        integer odometer_km
        numeric cost_amount
        text currency
        text provider_name
        text receipt_url
        text receipt_filename
        text notes
        boolean was_on_time
        timestamptz created_at
    }

    NOTIFICATIONS_LOG {
        uuid id PK
        uuid user_id FK
        uuid vehicle_id FK
        uuid plan_id FK
        text channel
        text severity
        text dedup_key UK
        text title
        text message
        text delivery_status
        timestamptz read_at
        timestamptz sent_at
    }
```

---

## 3. Esquema SQL Canónico (PostgreSQL / PGlite)

```sql
-- ============================================================================
-- AutoCare Preventivo - Esquema Inicial (PostgreSQL 17 / PGlite)
-- ============================================================================

-- 1. Área: usuarios_y_vehiculos
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  preferred_unit TEXT NOT NULL DEFAULT 'km' CHECK (preferred_unit IN ('km')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  alias TEXT NOT NULL,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER NOT NULL CHECK (year >= 1950 AND year <= 2100),
  license_plate TEXT,
  vin TEXT,
  fuel_type TEXT NOT NULL DEFAULT 'gasoline'
    CHECK (fuel_type IN ('gasoline', 'diesel', 'hybrid', 'electric', 'other')),
  current_odometer_km INTEGER NOT NULL DEFAULT 0 CHECK (current_odometer_km >= 0),
  avg_km_per_day NUMERIC(8, 2) NOT NULL DEFAULT 35.00 CHECK (avg_km_per_day > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vehicles_user_id ON vehicles(user_id);

-- 2. Área: lecturas_odometro
CREATE TABLE IF NOT EXISTS odometer_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reading_km INTEGER NOT NULL CHECK (reading_km >= 0),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_correction BOOLEAN NOT NULL DEFAULT FALSE,
  correction_reason TEXT,
  source TEXT NOT NULL DEFAULT 'manual'
    CHECK (source IN ('manual', 'service', 'initial', 'mcp')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_correction_reason CHECK (
    is_correction = FALSE OR (correction_reason IS NOT NULL AND LENGTH(TRIM(correction_reason)) >= 5)
  )
);

CREATE INDEX IF NOT EXISTS idx_odometer_vehicle_recorded
  ON odometer_readings(vehicle_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_odometer_user_id ON odometer_readings(user_id);

-- 3. Área: planes_mantenimiento
CREATE TABLE IF NOT EXISTS maintenance_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service_type TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL
    CHECK (category IN ('oil', 'tires', 'brakes', 'filters', 'battery', 'insurance', 'registration', 'general')),
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('mileage', 'date', 'both')),
  interval_km INTEGER CHECK (interval_km IS NULL OR interval_km > 0),
  interval_months INTEGER CHECK (interval_months IS NULL OR interval_months > 0),
  last_service_km INTEGER CHECK (last_service_km IS NULL OR last_service_km >= 0),
  last_service_date DATE,
  next_due_km INTEGER CHECK (next_due_km IS NULL OR next_due_km >= 0),
  next_due_date DATE,
  warning_km_before INTEGER NOT NULL DEFAULT 500 CHECK (warning_km_before >= 0),
  warning_days_before INTEGER NOT NULL DEFAULT 15 CHECK (warning_days_before >= 0),
  status TEXT NOT NULL DEFAULT 'OK' CHECK (status IN ('OK', 'DUE_SOON', 'OVERDUE')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_plans_vehicle_status
  ON maintenance_plans(vehicle_id, status) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_plans_user_id ON maintenance_plans(user_id);

-- 4. Área: servicios_y_gastos
CREATE TABLE IF NOT EXISTS services_and_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES maintenance_plans(id) ON DELETE SET NULL,
  category TEXT NOT NULL
    CHECK (category IN ('oil', 'tires', 'brakes', 'filters', 'battery', 'insurance', 'registration', 'fuel', 'repair', 'general')),
  title TEXT NOT NULL,
  performed_at DATE NOT NULL,
  odometer_km INTEGER NOT NULL CHECK (odometer_km >= 0),
  cost_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (cost_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  provider_name TEXT,
  receipt_url TEXT,
  receipt_filename TEXT,
  notes TEXT,
  was_on_time BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_services_vehicle_date
  ON services_and_expenses(vehicle_id, performed_at DESC);
CREATE INDEX IF NOT EXISTS idx_services_user_id ON services_and_expenses(user_id);

-- 5. Área: notificaciones_log
CREATE TABLE IF NOT EXISTS notifications_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES maintenance_plans(id) ON DELETE CASCADE,
  channel TEXT NOT NULL DEFAULT 'in_app'
    CHECK (channel IN ('in_app', 'email', 'push', 'whatsapp')),
  severity TEXT NOT NULL CHECK (severity IN ('DUE_SOON', 'OVERDUE')),
  dedup_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'simulated'
    CHECK (delivery_status IN ('pending', 'sent', 'simulated', 'failed')),
  read_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_sent
  ON notifications_log(user_id, sent_at DESC);
```

---

## 4. Invariantes de Integridad y Migraciones

1. **Idempotencia:** Todas las migraciones usan `CREATE TABLE IF NOT EXISTS` y `CREATE INDEX IF NOT EXISTS` (o tabla de control `schema_migrations`) para ejecutarse de forma segura tanto en PGlite como en PostgreSQL.
2. **Aislamiento por `user_id`:** Cada tabla dependiente replica `user_id` con llave foránea a `users(id)` para permitir validación directa sin joins costosos y garantizar `RN-09`.
3. **Semántica de fechas/números:** En el serializador JSON de la API, `NUMERIC` (`avg_km_per_day`, `cost_amount`) se convierte explícitamente a `number` en JavaScript y las columnas `DATE` se serializan como `YYYY-MM-DD`.
