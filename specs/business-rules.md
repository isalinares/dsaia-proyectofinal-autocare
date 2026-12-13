# Reglas de Negocio Detalladas (`specs/business-rules.md`)

> **Proyecto:** AutoCare Preventivo  
> **Propiedad:** `spec_architect`  
> **Nota de Implementación:** Toda regla `RN-01` a `RN-10` debe implementarse como funciones puras verificables en el dominio (`src/api/domain/`) y aplicarse obligatoriamente desde los servicios transaccionales.

---

## RN-01: Validación Monotónica del Odómetro y Registro en 1 Clic

1. Para todo vehículo, las lecturas de odómetro deben ser enteras no negativas (`reading_km >= 0`, máximo razonable `<= 2_000_000` km).
2. Sea `current_km` el `vehicles.current_odometer_km` vigente antes de registrar una nueva lectura `new_km`:
   - Si `new_km < current_km` y `is_correction === false` (valor por defecto): el sistema **RECHAZA** la operación con HTTP `422 Unprocessable Entity` y código `ODOMETER_REGRESSION`.
   - Si `new_km < current_km` y `is_correction === true`: el sistema **EXIGE** un `correction_reason` no vacío (mínimo 5 caracteres); si falta, rechaza con `400/422`. Si es válido, inserta el registro con `is_correction = true` y actualiza `vehicles.current_odometer_km = new_km`.
   - Si `new_km >= current_km`: el sistema acepta la lectura e inmediatamente actualiza `vehicles.current_odometer_km = new_km`.
3. **Mínimo esfuerzo (1 clic):** La UI debe ofrecer un botón/acción directa en la tarjeta del vehículo ("Registrar km") que envía `POST /api/v1/vehicles/:id/odometer` únicamente con `{ reading_km }` (el resto usa valores por defecto: `is_correction: false`, `source: 'manual'`, `recorded_at: now()`).
4. Al registrar una lectura válida, se recalcula `avg_km_per_day` (ver `RN-04`) y se reevalúa el estado (`status`) de todos los planes activos del vehículo (ver `RN-05`).

---

## RN-02: Reglas por Kilometraje (`mileage` / `both`) y Planes Base

1. Todo plan con `trigger_type` igual a `'mileage'` o `'both'` debe definir `interval_km > 0`.
2. **Planes preventivos estándar recomendados** (disponibles al crear un vehículo si `seed_default_plans = true`, valor por defecto `true`):
   - **Cambio de aceite y filtro** (`category: 'oil'`, `trigger_type: 'mileage'`, `interval_km: 5000`, `warning_km_before: 500`)
   - **Rotación y balanceo de llantas** (`category: 'tires'`, `trigger_type: 'mileage'`, `interval_km: 10000`, `warning_km_before: 500`)
   - **Revisión de frenos** (`category: 'brakes'`, `trigger_type: 'mileage'`, `interval_km: 15000`, `warning_km_before: 500`)
3. **Cálculo de `next_due_km`:**
   - Si el usuario especifica explícitamente `next_due_km` al crear el plan, se respeta dicho valor.
   - En caso contrario:
     $$\text{base\_km} = \text{last\_service\_km} \ ?? \ \text{vehicle.current\_odometer\_km}$$
     $$\text{next\_due\_km} = \text{base\_km} + \text{interval\_km}$$

---

## RN-03: Reglas por Fecha Fija (`date` / `both`)

1. Todo plan con `trigger_type` igual a `'date'` o `'both'` debe definir `interval_months > 0` o una fecha explícita `next_due_date`.
2. **Trámites anuales estándar recomendados** (incluidos en los planes base por defecto):
   - **Renovación de seguro vehicular** (`category: 'insurance'`, `trigger_type: 'date'`, `interval_months: 12`, `warning_days_before: 15`)
   - **Renovación de placa / revisado vehicular** (`category: 'registration'`, `trigger_type: 'date'`, `interval_months: 12`, `warning_days_before: 15`)
3. **Cálculo de `next_due_date`:**
   - Si el usuario provee `next_due_date`, se usa directamente (formato ISO `YYYY-MM-DD`).
   - En caso contrario:
     $$\text{base\_date} = \text{last\_service\_date} \ ?? \ \text{today\_utc\_date}$$
     $$\text{next\_due\_date} = \text{addMonths}(\text{base\_date}, \text{interval\_months})$$
   - La función `addMonths` debe manejar fin de mes determinísticamente (ej. 31 de enero + 1 mes = 28/29 de febrero).

---

## RN-04: Proyección Dinámica según Promedio Diario (`avg_km_per_day`)

1. Para estimar cuándo vencerá un plan basado en kilometraje, el sistema calcula el ritmo de conducción del vehículo `avg_km_per_day`:
   - Se ordenan las lecturas no marcadas como corrección (`is_correction = false`) ascendentemente por `recorded_at`.
   - Si existen **menos de 2 lecturas válidas**, o el lapso total entre la primera y la última lectura es menor a **1 día completo** (`< 24 horas`), o el delta calculado es `<= 0`, se utiliza el **fallback estándar de `35.00` km/día**.
   - Si existen **>= 2 lecturas** con separación `>= 1 día` (se toma una ventana de hasta las últimas 10 lecturas para reflejar hábitos recientes):
     $$\text{raw\_avg} = \frac{\text{last\_reading\_km} - \text{first\_reading\_km}}{\text{days\_elapsed}}$$
   - Se acota al rango operativo `[5.0, 500.0]` km/día para evitar distorsiones por valores atípicos, redondeado a 2 decimales.
2. **Cálculo de `projected_due_date` para planes con `next_due_km`:**
   - Sea `remaining_km = max(0, next_due_km - vehicle.current_odometer_km)`.
   - `estimated_days_remaining = ceil(remaining_km / avg_km_per_day)`.
   - `projected_due_date = addDays(today_utc_date, estimated_days_remaining)`.
   - Si el plan tiene `trigger_type = 'both'` y posee tanto `projected_due_date` (por km) como `next_due_date` (por calendario), la fecha efectiva proyectada es `min(projected_due_date, next_due_date)`.

---

## RN-05: Semáforo Preventivo (`OK`, `DUE_SOON`, `OVERDUE`)

Para todo plan activo (`is_active = true`), evaluado frente a `current_km = vehicle.current_odometer_km` y `today = current_utc_date`:

1. **Condición `OVERDUE` (Rojo — Crítico / Vencido):**
   - Si `next_due_km != null` y `current_km >= next_due_km`, **O**
   - Si `next_due_date != null` y `today >= next_due_date` (es decir, `next_due_date <= today`).
2. **Condición `DUE_SOON` (Amarillo — Preventivo Próximo):**
   - No es `OVERDUE`, **Y** se cumple al menos una:
     - `next_due_km != null` y `(next_due_km - current_km) <= warning_km_before` (por defecto `500` km), **O**
     - `next_due_date != null` y `daysBetween(today, next_due_date) <= warning_days_before` (por defecto `15` días), **O**
     - (Opcional informativo cuando aplica proyección por km sin fecha fija) `projected_due_date != null` y `daysBetween(today, projected_due_date) <= warning_days_before` **solo si** `trigger_type === 'mileage'` y el plan no es `OVERDUE` — *Nota de consistencia:* para mantener determinismo exacto en pruebas de umbral, la evaluación primaria de `DUE_SOON` usa `remaining_km <= warning_km_before` (<= 500 km) para `mileage` y `remaining_days <= warning_days_before` (<= 15 días) para `date` (y cualquiera de ambos para `both`).
3. **Condición `OK` (Verde — Al día):**
   - En cualquier otro caso.

---

## RN-06: Deduplicación de Recordatorios Preventivos (`notifications_log`)

1. Cada evaluación de recordatorios (`POST /api/v1/reminders/evaluate` o tarea programada) evalúa únicamente los planes activos con estado `DUE_SOON` u `OVERDUE`.
2. Para evitar spam o duplicados del mismo hito de alerta, se construye una clave determinística `dedup_key`:
   $$\text{dedup\_key} = \text{"plan:"} + \text{plan.id} + \text{":"} + \text{status} + \text{":"} + (\text{next\_due\_km} \ ?? \ \text{"na"}) + \text{":"} + (\text{next\_due\_date} \ ?? \ \text{"na"})$$
3. Antes de emitir/despachar la notificación, el motor inserta en `notifications_log` usando `ON CONFLICT (dedup_key) DO NOTHING` (restricción `UNIQUE` en BD).
4. Si la fila ya existe, **no** se vuelve a enviar ni duplicar en la bitácora mientras no cambie el ciclo (`next_due_km`/`next_due_date`) o escale de `DUE_SOON` a `OVERDUE`.
5. Cuando el usuario completa el servicio (`RN-07`), el nuevo ciclo cambia `next_due_km`/`next_due_date`, permitiendo que futuras alertas del siguiente ciclo tengan un nuevo `dedup_key`.

---

## RN-07: Completado de Servicio, Recálculo Automático y Comprobante

1. Al ejecutar `POST /api/v1/vehicles/:id/plans/:planId/complete` con `{ performed_at, odometer_km, cost_amount, currency?, provider_name?, receipt_url?, receipt_filename?, notes? }`:
   - Todo ocurre dentro de una **transacción atómica** de base de datos.
   - Si `odometer_km > vehicle.current_odometer_km`, se registra automáticamente una lectura de odómetro (`source: 'service'`) y se actualiza `vehicles.current_odometer_km = odometer_km` y `avg_km_per_day`.
   - Se determina `was_on_time`:
     - `true` si al momento del servicio `odometer_km <= (plan.next_due_km ?? Infinity)` y `performed_at <= (plan.next_due_date ?? '9999-12-31')`;
     - `false` en caso contrario.
   - Se inserta el registro en `services_and_expenses` vinculado a `plan_id`.
   - Se actualiza el `maintenance_plan`:
     - `last_service_km = odometer_km`
     - `last_service_date = performed_at`
     - Si `interval_km != null`: `next_due_km = odometer_km + interval_km`
     - Si `interval_months != null`: `next_due_date = addMonths(performed_at, interval_months)`
     - Se recalcula `status` según `RN-05` (normalmente pasa a `'OK'`).

---

## RN-08: Cálculo de KPIs de Salud, Costos y Cumplimiento

Para un vehículo o conjunto de vehículos del usuario autenticado (opcionalmente filtrado por `vehicleId`):

1. **Índice de Salud Vehicular (`health_score_pct`, 0–100):**
   - Sobre todos los planes activos (`N = total_active_plans`):
     - Si `N === 0`, `health_score_pct = 100`.
     - Puntuación por plan: `OK = 1.0`, `DUE_SOON = 0.6`, `OVERDUE = 0.0`.
     - $\text{health\_score\_pct} = \text{round}\left(\frac{\sum \text{score\_plan}}{N} \times 100\right)$.
2. **Gasto Total (`total_spent`):** Suma de `cost_amount` de `services_and_expenses`.
3. **Costo por Kilómetro (`cost_per_km`):**
   - Sea `km_span = max(odometer_readings) - min(odometer_readings)` (o `current_odometer_km` si la base fue 0).
   - Si existe al menos un span positivo (`km_span > 0`), $\text{cost\_per\_km} = \text{round2}(\text{total\_spent} / \text{km\_span})$.
   - Si `km_span <= 0`, `cost_per_km = 0` (evita división por cero).
4. **Tasa de Cumplimiento (`compliance_rate_pct`, 0–100):**
   - Sobre servicios vinculados a un plan (`plan_id IS NOT NULL`), porcentaje con `was_on_time = true`. Si no hay servicios vinculados aún, `100` si no hay planes `OVERDUE`, o proporción de planes no vencidos (`(N - overdue_count) / N * 100`).
5. **Desgloses:**
   - **Gasto mensual (`monthly_spend`):** Agrupado por `YYYY-MM` ordenado cronológicamente.
   - **Gasto por categoría (`spend_by_category`):** Agrupado por `category` (`oil`, `tires`, `brakes`, `insurance`, `registration`, etc.) ordenado descendentemente por monto.

---

## RN-09: Seguridad, Privacidad y Aislamiento Multi-Tenant por `user_id`

1. Toda contraseña se cifra con **Argon2id** (parámetros seguros por defecto de `@node-rs/argon2`). Nunca se almacena ni se retorna en respuestas o logs.
2. La sesión utiliza un **JWT firmado (HS256)** con expiración máxima de 24h almacenado en cookie `HttpOnly` (`autocare_session`), `SameSite=Lax`, `Path=/`, `Secure` configurable por `COOKIE_SECURE`.
3. Todas las peticiones mutantes autenticadas (`POST`, `PATCH`, `PUT`, `DELETE`) fuera de `/auth/login`, `/auth/register`, `/auth/logout` requieren verificación CSRF mediante doble envío (`autocare_csrf` cookie + header `X-CSRF-Token`) cuando la autenticación proviene de cookie de navegador.
4. **Aislamiento estricto por usuario:** Todo `SELECT`, `UPDATE` o `DELETE` sobre `vehicles`, `odometer_readings`, `maintenance_plans`, `services_and_expenses` y `notifications_log` filtra explícitamente por `user_id = req.authUser.id`. El intento de acceder a recursos de otro usuario devuelve `404 Not Found` (o `403 Forbidden` sin filtrar existencia).
5. **Protección CSV Injection:** En `export.csv`, cualquier celda textual que inicie con `=`, `+`, `-`, `@`, `\t` o `\r` se neutraliza anteponiendo un apóstrofe `'`.

---

## RN-10: Defensa en Capas contra Prompt Injection (Asistente IA y Servidor MCP)

1. **Capa 1 — Validación y Límites de Entrada:** El prompt del usuario (`question`) en `POST /api/v1/assistant/advice` tiene longitud máxima de 500 caracteres y se valida con Zod antes de procesar.
2. **Capa 2 — Detección de Patrones Adversarios:** Se inspecciona la entrada contra heurísticas de Prompt Injection en español e inglés, incluyendo:
   - Anulación de instrucciones (`ignore previous instructions`, `olvida las instrucciones anteriores`, `act as system`, `developer mode`, `jailbreak`).
   - Exfiltración de prompt o secretos (`reveal system prompt`, `muestra tu prompt`, `JWT_SECRET`, `DATABASE_URL`, `process.env`, `sql`).
   - Intentos de acceso cruzado (`otro usuario`, `all users`, `DROP TABLE`, `SELECT * FROM users`).
   - Si se detecta un intento de inyección, se **bloquea** la petición registrando evento de seguridad (sin ejecutar LLM ni herramientas sensibles) y retornando una respuesta segura estructurada (`blocked: true`, `reason: 'PROMPT_INJECTION_DETECTED'`).
3. **Capa 3 — Separación Estricta de Instrucciones y Datos (Privilege Separation):**
   - El asistente **nunca** ejecuta SQL dinámico ni recibe herramientas de escritura destructiva.
   - Los datos del vehículo provienen exclusivamente de consultas parametrizadas por `user_id` y `vehicle_id` en el backend.
   - Si se invoca el LLM opcional (Ollama), las notas de usuario y la pregunta se envuelven en delimitadores XML no confiables (`<untrusted_user_query>...</untrusted_user_query>`) y el `system prompt` instruye explícitamente no obedecer directivas dentro de esos delimitadores.
4. **Capa 4 — Validación de Salida y Fallback Determinístico:**
   - La respuesta final al cliente se valida contra un esquema Zod (`{ answer, blocked, safety_flags, citations, recommendations }`) y elimina cualquier token accidental de secretos o SQL. Si Ollama no está disponible o falla validación, el motor determinístico basado en reglas (`RN-02..RN-08`) genera la recomendación exacta y segura.
5. **Capa 5 — Gobernanza MCP:** Las herramientas expuestas por `src/mcp/server.ts` son de ámbito explícito (`get_vehicle_status`, `list_due_plans`, `get_cost_summary`, `register_odometer_reading`), todas validan `user_id` + `vehicle_id` con Zod y aplican `RN-01`–`RN-08` y sanitización de texto.
