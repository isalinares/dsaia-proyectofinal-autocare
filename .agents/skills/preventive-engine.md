# Skill: `preventive-engine` — Motor de Cálculo Preventivo AutoCare

> **Ámbito:** `backend_engineer`, `qa_devops_engineer`  
> **Propósito:** Garantizar implementación exacta, pura y determinística de las reglas `RN-01` a `RN-08`.

---

## 1. Principio de Pureza del Dominio

Todas las funciones del motor preventivo deben vivir en `src/api/domain/` **sin importar clientes de BD, Fastify ni variables de entorno globales**. Deben recibir entradas explícitas (incluyendo `now: Date` cuando aplique) para que las pruebas unitarias sean 100% determinísticas.

---

## 2. Fórmulas y Reglas Exactas a Implementar

### 2.1 Validación Monotónica del Odómetro (`RN-01`)
- Entrada: `{ currentKm, newKm, isCorrection, correctionReason }`.
- Regla:
  - Si `newKm < 0` o `newKm > 2_000_000` o no es entero -> error de validación (`400`).
  - Si `newKm < currentKm`:
    - Si `!isCorrection` -> lanzar error de dominio `ODOMETER_REGRESSION` (`422`).
    - Si `isCorrection && (!correctionReason || correctionReason.trim().length < 5)` -> error de validación (`400/422`).

### 2.2 Promedio Diario de Kilometraje (`RN-04`)
- Filtrar lecturas con `is_correction === false`.
- Ordenar ascendentemente por `recorded_at`.
- Tomar como máximo las últimas `10` lecturas.
- Si `readings.length < 2` -> retornar `35.00`.
- Calcular `daysElapsed = (last.recorded_at - first.recorded_at) / 86_400_000`.
- Si `daysElapsed < 1` o `(last.reading_km - first.reading_km) <= 0` -> retornar `35.00`.
- Calcular `raw = (last.reading_km - first.reading_km) / daysElapsed`.
- Acotar `clamp(raw, 5, 500)` y redondear a 2 decimales (`Math.round(val * 100) / 100`).

### 2.3 Proyección y Semáforo (`RN-02`, `RN-03`, `RN-04`, `RN-05`)
- **Fecha proyectada por km:**
  - `remainingKm = Math.max(0, next_due_km - current_odometer_km)`
  - `daysRemaining = Math.ceil(remainingKm / avg_km_per_day)`
  - `projectedKmDate = addDaysUTC(todayUTC, daysRemaining)`
- **Fecha efectiva proyectada (`projected_due_date`):**
  - `mileage`: `projectedKmDate`
  - `date`: `next_due_date`
  - `both`: menor entre `projectedKmDate` y `next_due_date` (cuando ambos existen).
- **Semáforo (`status`):**
  1. `OVERDUE` si `(next_due_km !== null && current_odometer_km >= next_due_km)` O `(next_due_date !== null && todayUTC >= next_due_date)`.
  2. `DUE_SOON` si no es `OVERDUE` y `(next_due_km !== null && (next_due_km - current_odometer_km) <= warning_km_before)` O `(next_due_date !== null && diffDaysUTC(todayUTC, next_due_date) <= warning_days_before)`.
  3. `OK` en otro caso.

### 2.4 Deduplicación (`RN-06`)
- Formato exacto:
  `plan:${plan.id}:${plan.status}:${plan.next_due_km ?? 'na'}:${plan.next_due_date ?? 'na'}`

### 2.5 KPIs de Dashboard (`RN-08`)
- `health_score_pct`: promedio ponderado (`OK = 1.0`, `DUE_SOON = 0.6`, `OVERDUE = 0.0`) sobre planes activos * 100, redondeado al entero más cercano (`100` si no hay planes activos).
- `cost_per_km`: `total_spent / km_span` redondeado a 2 decimales (`0` si `km_span <= 0`).
- `compliance_rate_pct`: porcentaje de servicios vinculados a plan con `was_on_time === true` (si no hay servicios vinculados, `Math.round(((N - overdueCount) / N) * 100)` o `100` si `N === 0`).

---

## 3. Lista de Verificación antes de Commit
- [ ] ¿Todas las operaciones con fechas usan UTC (`YYYY-MM-DD`) sin desplazamientos por zona horaria local?
- [ ] ¿`addMonths` maneja correctamente meses de 28/29/30/31 días?
- [ ] ¿Existen pruebas unitarias para umbrales exactos (`500 km`, `501 km`, `15 días`, `16 días`, `fallback 35 km/día`)?
