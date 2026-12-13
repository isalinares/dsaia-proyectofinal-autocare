# Contrato de API REST v1 (`specs/api.md`)

> **Proyecto:** AutoCare Preventivo  
> **Prefijo Base:** `/api/v1`  
> **Formato:** `application/json` (excepto `.ics`, `.csv`, `.pdf`)  
> **Consumidores:** `backend_engineer` (implementación exacta), `frontend_engineer` (cliente tipado), `qa_devops_engineer` (tests de integración/E2E)

---

## 1. Convenciones Generales, Autenticación y Errores

### 1.1 Autenticación y CSRF
- Al hacer `POST /auth/register` o `POST /auth/login`, el servidor establece dos cookies:
  1. `autocare_session`: JWT firmado (HS256), `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=86400`.
  2. `autocare_csrf`: Token aleatorio opaco **legible por JS** (`HttpOnly=false`, `SameSite=Lax`, `Path=/`).
- Para clientes de navegador (con cookie `autocare_session`), toda petición mutante (`POST`, `PATCH`, `DELETE`) fuera de `/auth/register`, `/auth/login`, `/auth/logout` debe incluir el header:
  `X-CSRF-Token: <valor de autocare_csrf>`
  *(Nota: el backend también puede aceptar `Authorization: Bearer <token>` en tests automatizados o herramientas CLI sin cookie, o validar ambos consistentemente; si la cookie `autocare_session` está presente sin header Bearer, el header `X-CSRF-Token` es obligatorio).*

### 1.2 Formato Estándar de Errores
```json
{
  "error": {
    "code": "ODOMETER_REGRESSION",
    "message": "La lectura (41000 km) es menor al odómetro actual (42500 km). Marca 'is_correction' y provee un motivo.",
    "details": {}
  }
}
```
Códigos HTTP estándar: `200`, `201`, `400` (`VALIDATION_ERROR`), `401` (`UNAUTHORIZED`), `403` (`CSRF_INVALID` / `FORBIDDEN`), `404` (`NOT_FOUND`), `409` (`CONFLICT`), `422` (`ODOMETER_REGRESSION` / `BUSINESS_RULE_VIOLATION`), `500` (`INTERNAL_ERROR`).

---

## 2. Endpoints de Salud

### `GET /api/v1/health`
- **Auth:** Pública.
- **Respuesta `200 OK`:**
```json
{
  "status": "ok",
  "service": "autocare-preventivo-api",
  "dbDriver": "pglite",
  "dbConnected": true,
  "notificationMode": "simulated",
  "timestamp": "2026-12-13T21:30:00.000Z"
}
```

---

## 3. Autenticación (`/api/v1/auth`)

### `POST /api/v1/auth/register`
- **Body (Zod):** `{ "email": string (email), "full_name": string (min 2, max 100), "password": string (min 8, max 128) }`
- **Respuesta `201 Created`:** Establece cookies `autocare_session` y `autocare_csrf`.
```json
{
  "user": {
    "id": "uuid",
    "email": "carlos@autocare.local",
    "full_name": "Carlos Mendoza",
    "preferred_unit": "km",
    "created_at": "2026-12-13T21:30:00.000Z"
  },
  "csrfToken": "random-hex"
}
```
- **Errores:** `409 EMAIL_ALREADY_EXISTS`, `400 VALIDATION_ERROR`.

### `POST /api/v1/auth/login`
- **Body (Zod):** `{ "email": string, "password": string }`
- **Respuesta `200 OK`:** Igual que `/register` + establece cookies.
- **Errores:** `401 INVALID_CREDENTIALS`.

### `POST /api/v1/auth/logout`
- **Auth:** Opcional/Autenticada. Limpia cookies `autocare_session` y `autocare_csrf`.
- **Respuesta `200 OK`:** `{ "ok": true }`

### `GET /api/v1/auth/me`
- **Auth:** Requerida.
- **Respuesta `200 OK`:** `{ "user": { "id", "email", "full_name", "preferred_unit", "created_at" }, "csrfToken": "..." }`

---

## 4. Vehículos (`/api/v1/vehicles`)

*Todos los endpoints siguientes requieren autenticación (`401`) y filtran estrictamente por `user_id` (`RN-09`).*

### `GET /api/v1/vehicles`
- **Respuesta `200 OK`:**
```json
{
  "vehicles": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "alias": "Corolla Diario",
      "make": "Toyota",
      "model": "Corolla",
      "year": 2019,
      "license_plate": "PA-1234",
      "vin": "JTDBR32E...",
      "fuel_type": "gasoline",
      "current_odometer_km": 45200,
      "avg_km_per_day": 38.5,
      "health_score_pct": 87,
      "summary": { "ok": 4, "due_soon": 1, "overdue": 0 },
      "created_at": "...",
      "updated_at": "..."
    }
  ]
}
```

### `POST /api/v1/vehicles`
- **Body (Zod):**
  - `alias` (string, 1..80, requerido)
  - `make` (string, 1..60, requerido)
  - `model` (string, 1..60, requerido)
  - `year` (int, 1950..2100, requerido)
  - `license_plate` (string?, max 20)
  - `vin` (string?, max 30)
  - `fuel_type` (`'gasoline' | 'diesel' | 'hybrid' | 'electric' | 'other'`, default `'gasoline'`)
  - `current_odometer_km` (int >= 0, default `0`)
  - `seed_default_plans` (boolean, default `true`) -> crea los 5 planes estándar (`RN-02`, `RN-03`) y lectura inicial si `current_odometer_km > 0`.
- **Respuesta `201 Created`:** `{ "vehicle": { ... }, "plans": [ ... ] }`

### `GET /api/v1/vehicles/:id`
- **Respuesta `200 OK`:** `{ "vehicle": { ... }, "plans": [ ... ], "recent_readings": [ ... ] }`
- **Errores:** `404 NOT_FOUND` (si no existe o pertenece a otro usuario).

### `PATCH /api/v1/vehicles/:id`
- **Body (Zod):** Campos opcionales `alias`, `make`, `model`, `year`, `license_plate`, `vin`, `fuel_type`. *(El odómetro se actualiza por `/odometer` para preservar `RN-01`.)*
- **Respuesta `200 OK`:** `{ "vehicle": { ... } }`

### `DELETE /api/v1/vehicles/:id`
- **Respuesta `200 OK`:** `{ "deleted": true, "id": "uuid" }`

---

## 5. Lecturas de Odómetro (`/api/v1/vehicles/:id/odometer`)

### `GET /api/v1/vehicles/:id/odometer`
- **Respuesta `200 OK`:**
```json
{
  "vehicle_id": "uuid",
  "current_odometer_km": 45200,
  "avg_km_per_day": 38.5,
  "readings": [
    {
      "id": "uuid",
      "vehicle_id": "uuid",
      "reading_km": 45200,
      "recorded_at": "2026-12-13T20:00:00.000Z",
      "is_correction": false,
      "correction_reason": null,
      "source": "manual"
    }
  ]
}
```

### `POST /api/v1/vehicles/:id/odometer`
- **Body (Zod):**
  - `reading_km` (int, `0..2_000_000`, requerido)
  - `recorded_at` (ISO datetime string, opcional -> default `now()`)
  - `is_correction` (boolean, default `false`)
  - `correction_reason` (string?, requerido si `is_correction === true`, min 5 chars)
  - `source` (`'manual' | 'service' | 'initial' | 'mcp'`, default `'manual'`)
- **Comportamiento (`RN-01`, `RN-04`, `RN-05`):**
  - Valida monotonicidad (`422 ODOMETER_REGRESSION` si retrocede sin corrección).
  - Inserta lectura, actualiza `vehicles.current_odometer_km`, recalcula `avg_km_per_day` y reevalúa todos los `maintenance_plans` del vehículo.
- **Respuesta `201 Created`:**
```json
{
  "reading": { "id": "uuid", "reading_km": 45700, "is_correction": false, "..." : "..." },
  "vehicle": { "id": "uuid", "current_odometer_km": 45700, "avg_km_per_day": 41.2 },
  "plans": [ { "id": "uuid", "title": "Cambio de aceite", "status": "DUE_SOON", "projected_due_date": "2026-12-20" } ]
}
```

---

## 6. Planes Preventivos y Calendario `.ics` (`/api/v1/vehicles/:id/plans`)

### `GET /api/v1/vehicles/:id/plans`
- **Respuesta `200 OK`:**
```json
{
  "plans": [
    {
      "id": "uuid",
      "vehicle_id": "uuid",
      "service_type": "oil_change",
      "title": "Cambio de aceite y filtro",
      "category": "oil",
      "trigger_type": "mileage",
      "interval_km": 5000,
      "interval_months": null,
      "last_service_km": 41000,
      "last_service_date": "2026-09-01",
      "next_due_km": 46000,
      "next_due_date": null,
      "projected_due_date": "2026-12-25",
      "remaining_km": 300,
      "remaining_days": 12,
      "warning_km_before": 500,
      "warning_days_before": 15,
      "status": "DUE_SOON",
      "is_active": true,
      "notes": null
    }
  ]
}
```

### `POST /api/v1/vehicles/:id/plans`
- **Body (Zod):**
  - `service_type` (string, min 2, max 60)
  - `title` (string, min 2, max 120)
  - `category` (`'oil' | 'tires' | 'brakes' | 'filters' | 'battery' | 'insurance' | 'registration' | 'general'`)
  - `trigger_type` (`'mileage' | 'date' | 'both'`)
  - `interval_km` (int > 0, obligatorio si `trigger_type` es `'mileage'` o `'both'`)
  - `interval_months` (int > 0, obligatorio si `'date'` o `'both'` salvo si viene `next_due_date`)
  - `last_service_km` (int >= 0, opcional)
  - `last_service_date` (`YYYY-MM-DD`, opcional)
  - `next_due_km` (int >= 0, opcional)
  - `next_due_date` (`YYYY-MM-DD`, opcional)
  - `warning_km_before` (int >= 0, default `500`)
  - `warning_days_before` (int >= 0, default `15`)
  - `notes` (string?, max 500)
- **Respuesta `201 Created`:** `{ "plan": { ... } }`

### `POST /api/v1/vehicles/:id/plans/:planId/complete`
- **Body (Zod):**
  - `performed_at` (`YYYY-MM-DD`, default hoy UTC)
  - `odometer_km` (int >= 0, requerido)
  - `cost_amount` (number >= 0, default `0`)
  - `currency` (string, default `'USD'`)
  - `provider_name` (string?, max 120)
  - `receipt_url` (string?, max 500)
  - `receipt_filename` (string?, max 200)
  - `notes` (string?, max 500)
- **Comportamiento (`RN-07`):** Crea registro en `services_and_expenses`, marca `was_on_time`, actualiza odómetro si `odometer_km > current_odometer_km`, recalcula `next_due_km`/`next_due_date` y deja `plan` evaluado (`OK`).
- **Respuesta `200 OK`:** `{ "plan": { ... }, "service": { ... }, "vehicle": { ... } }`

### `GET /api/v1/vehicles/:id/plans/:planId/calendar.ics`
- **Auth:** Requerida (aislada por `user_id`).
- **Respuesta `200 OK`:**
  - `Content-Type: text/calendar; charset=utf-8`
  - `Content-Disposition: attachment; filename="autocare-plan-<planId>.ics"`
  - Cuerpo RFC 5545 válido (`BEGIN:VCALENDAR` ... `BEGIN:VEVENT` ... `SUMMARY`, `DTSTART;VALUE=DATE`, `DESCRIPTION`, `END:VEVENT` ... `END:VCALENDAR`), usando `next_due_date` o `projected_due_date`.

---

## 7. Servicios y Gastos (`/api/v1/vehicles/:id/services`)

### `GET /api/v1/vehicles/:id/services`
- **Respuesta `200 OK`:** `{ "services": [ ... ] }` ordenado por `performed_at DESC`.

### `POST /api/v1/vehicles/:id/services`
- **Body (Zod):**
  - `plan_id` (uuid?, opcional)
  - `category` (`'oil' | 'tires' | 'brakes' | 'filters' | 'battery' | 'insurance' | 'registration' | 'fuel' | 'repair' | 'general'`)
  - `title` (string, min 2, max 120)
  - `performed_at` (`YYYY-MM-DD`, requerido)
  - `odometer_km` (int >= 0, requerido)
  - `cost_amount` (number >= 0, requerido)
  - `currency` (string, default `'USD'`)
  - `provider_name` (string?, max 120)
  - `receipt_data_base64` (string?, opcional; si se envía con `receipt_filename`, se guarda en adaptador local/S3 y genera `receipt_url`)
  - `receipt_filename` (string?, max 200)
  - `receipt_url` (string?, max 500)
  - `notes` (string?, max 500)
- **Respuesta `201 Created`:** `{ "service": { ... } }`

---

## 8. Recordatorios y Bitácora (`/api/v1/reminders`, `/api/v1/notifications`)

### `POST /api/v1/reminders/evaluate`
- **Body (Zod opcional):** `{ "vehicleId"?: uuid, "channel"?: "in_app" | "email" | "push" | "whatsapp" }`
- **Comportamiento (`RN-06`):** Evalúa planes activos del usuario en `DUE_SOON` o `OVERDUE` e inserta alertas deduplicadas en `notifications_log`.
- **Respuesta `200 OK`:**
```json
{
  "evaluated_plans": 5,
  "alerts_created": 2,
  "alerts_deduplicated": 1,
  "notifications": [ ... ]
}
```

### `GET /api/v1/notifications`
- **Query opcional:** `?vehicleId=<uuid>&unreadOnly=true|false`
- **Respuesta `200 OK`:** `{ "notifications": [ ... ], "unread_count": 2 }`

---

## 9. Reportes y Dashboards (`/api/v1/reports`)

### `GET /api/v1/reports/dashboard`
- **Query opcional:** `?vehicleId=<uuid>` (si se omite, agrega toda la flota del usuario autenticado).
- **Respuesta `200 OK` (`RN-08`):**
```json
{
  "scope": { "vehicleId": "uuid-o-null", "vehicle_count": 1 },
  "kpis": {
    "health_score_pct": 84,
    "total_spent": 465.50,
    "cost_per_km": 0.09,
    "compliance_rate_pct": 100,
    "active_plans_count": 5,
    "overdue_count": 0,
    "due_soon_count": 2,
    "ok_count": 3
  },
  "monthly_spend": [
    { "month": "2026-10", "amount": 120.00, "count": 1 },
    { "month": "2026-11", "amount": 345.50, "count": 2 }
  ],
  "spend_by_category": [
    { "category": "tires", "amount": 280.00, "count": 1 },
    { "category": "oil", "amount": 95.50, "count": 1 },
    { "category": "insurance", "amount": 90.00, "count": 1 }
  ],
  "upcoming_plans": [ ... ]
}
```

### `GET /api/v1/reports/export.csv`
- **Query opcional:** `?vehicleId=<uuid>`
- **Respuesta `200 OK`:**
  - `Content-Type: text/csv; charset=utf-8`
  - `Content-Disposition: attachment; filename="autocare-report.csv"`
  - Columnas: `vehicle_alias,performed_at,category,title,odometer_km,cost_amount,currency,provider_name,was_on_time,notes` con neutralización anti-CSV-injection (`RN-09`).

### `GET /api/v1/reports/export.pdf`
- **Query opcional:** `?vehicleId=<uuid>`
- **Respuesta `200 OK`:**
  - `Content-Type: application/pdf`
  - `Content-Disposition: attachment; filename="autocare-report.pdf"`
  - Documento PDF generado con **PDFKit** incluyendo encabezado de AutoCare Preventivo, fecha de emisión, resumen KPI (`health_score_pct`, `total_spent`, `cost_per_km`, `compliance_rate_pct`), tabla de planes preventivos con semáforo y tabla de servicios/gastos.

---

## 10. Asistente Preventivo Seguro (`/api/v1/assistant/advice`)

### `POST /api/v1/assistant/advice`
- **Body (Zod):** `{ "vehicleId": uuid, "question": string (min 2, max 500) }`
- **Comportamiento (`RN-10`):**
  1. Verifica propiedad de `vehicleId` por `user_id`.
  2. Ejecuta detector anti-prompt-injection sobre `question`.
  3. Si es ataque de inyección: responde `200 OK` con `blocked: true` (o `400` si inválido por Zod) sin ejecutar LLM ni exponer datos.
  4. Si es consulta legítima: arma resumen estructurado desde BD (planes `OVERDUE`/`DUE_SOON`, próximo vencimiento, KPIs), opcionalmente solicita redacción natural a Ollama dentro de delimitadores `<untrusted_user_query>`, valida salida con Zod y responde:
```json
{
  "blocked": false,
  "safety_flags": [],
  "mode": "deterministic_rules",
  "answer": "Tu Corolla Diario tiene 1 servicio próximo: Cambio de aceite y filtro en 300 km (fecha proyectada 2026-12-25).",
  "recommendations": [
    {
      "plan_id": "uuid",
      "title": "Cambio de aceite y filtro",
      "status": "DUE_SOON",
      "remaining_km": 300,
      "projected_due_date": "2026-12-25"
    }
  ]
}
```
  *(Cuando se bloquea una inyección:)*
```json
{
  "blocked": true,
  "safety_flags": ["PROMPT_INJECTION_DETECTED"],
  "mode": "security_guard",
  "answer": "Solicitud bloqueada por política de seguridad: solo puedo responder consultas sobre mantenimiento preventivo y costos de tus propios vehículos.",
  "recommendations": []
}
```
