# Matriz de Trazabilidad Completa (`docs/traceability.md`)

> **Proyecto:** AutoCare Preventivo  
> **Metodología:** Outcome-Driven Development (ODD) + Spec-Driven Development (SDD)  
> **Cadena de Trazabilidad:** `Outcome (O1–O4) -> Requisito (RF/RNF) -> Regla de Negocio (RN) -> Criterio de Aceptación (AC) -> Archivo de Prueba`

---

## 1. Matriz Principal de Trazabilidad (O1–O4)

| Outcome | Requisito(s) | Regla(s) de Negocio | Criterio(s) BDD | Implementación Principal | Evidencia Automatizada (Archivo de Prueba) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **O1: Adopción sin fricción del registro de odómetro** | `RF-02`, `RF-03`, `RF-09`, `RNF-04` | `RN-01`, `RN-02`, `RN-03` | `AC-03`, `AC-04`, `AC-05`, `AC-13` | `src/api/domain/preventive.ts`, `src/api/routes/vehicles.ts`, `src/api/routes/odometer.ts`, `src/web/components/OdometerQuickCard.tsx`, `src/web/public/manifest.webmanifest`, `src/web/public/sw.js` | `tests/api/unit/preventive.test.ts`, `tests/api/integration/api.test.ts`, `tests/web/components.test.tsx`, `tests/e2e/autocare.spec.ts` |
| **O2: Anticipación preventiva confiable** | `RF-04`, `RF-05`, `RF-06` | `RN-02`, `RN-03`, `RN-04`, `RN-05`, `RN-06`, `RN-07` | `AC-03`, `AC-06`, `AC-07`, `AC-09` | `src/api/domain/preventive.ts`, `src/api/services/vehicles.ts`, `src/api/services/reminders.ts`, `src/api/routes/plans.ts`, `src/api/routes/reminders.ts`, `src/web/components/TrafficLightPlans.tsx`, `src/web/components/NotificationsPanel.tsx` | `tests/api/unit/preventive.test.ts`, `tests/api/integration/api.test.ts`, `tests/web/components.test.tsx`, `tests/e2e/autocare.spec.ts` |
| **O3: Visibilidad financiera y de salud vehicular** | `RF-07`, `RF-08`, `RNF-04` | `RN-07`, `RN-08`, `RN-09` | `AC-10`, `AC-11`, `AC-12` | `src/api/domain/preventive.ts`, `src/api/domain/csv.ts`, `src/api/services/reports.ts`, `src/api/services/storage.ts`, `src/api/routes/services.ts`, `src/api/routes/reports.ts`, `src/web/components/KpiGrid.tsx`, `src/web/components/AnalyticsDashboard.tsx`, `src/web/components/ServicesHistoryPanel.tsx` | `tests/api/unit/preventive.test.ts`, `tests/api/unit/security-and-exports.test.ts`, `tests/api/integration/api.test.ts`, `tests/web/components.test.tsx`, `tests/e2e/autocare.spec.ts` |
| **O4: Ecosistema asistido seguro y portable** | `RF-01`, `RF-05`, `RF-09`, `RF-10`, `RNF-01`, `RNF-02`, `RNF-03`, `RNF-05`, `RNF-06`, `RNF-07` | `RN-09`, `RN-10` | `AC-01`, `AC-02`, `AC-08`, `AC-13`, `AC-14` | `src/api/security/auth.ts`, `src/api/middleware/auth-middleware.ts`, `src/api/domain/ics.ts`, `src/api/domain/prompt-guard.ts`, `src/api/services/assistant.ts`, `src/mcp/server.ts`, `src/web/components/AuthScreen.tsx`, `src/web/components/AssistantPanel.tsx` | `tests/api/unit/security-and-exports.test.ts`, `tests/api/integration/api.test.ts`, `tests/web/components.test.tsx`, `tests/e2e/autocare.spec.ts` |

---

## 2. Cobertura Detallada por Criterio de Aceptación (`AC-01` – `AC-14`)

| Criterio | Descripción Resumida | Capa(s) Verificada(s) | Archivo(s) de Prueba |
| :--- | :--- | :--- | :--- |
| **AC-01** | Registro con Argon2id (`$argon2id$`), cookies `HttpOnly` + `autocare_csrf`, `/auth/me` sin `password_hash` | Unit + Integration + Web | `tests/api/unit/security-and-exports.test.ts`, `tests/api/integration/api.test.ts`, `tests/web/components.test.tsx` |
| **AC-02** | Aislamiento estricto por `user_id` (`404`) y validación `X-CSRF-Token` (`403 CSRF_INVALID`) | Unit + Integration | `tests/api/unit/security-and-exports.test.ts`, `tests/api/integration/api.test.ts` |
| **AC-03** | Alta de vehículo con `seed_default_plans: true` generando los 5 planes estándar | Unit + Integration | `tests/api/unit/preventive.test.ts`, `tests/api/integration/api.test.ts` |
| **AC-04** | Validación monotónica del odómetro (`422 ODOMETER_REGRESSION`) y corrección explícita (`201`) | Unit + Integration + Web | `tests/api/unit/preventive.test.ts`, `tests/api/integration/api.test.ts`, `tests/web/components.test.tsx` |
| **AC-05** | Registro rápido de odómetro en 1 clic desde UI sin recargar página | Web + E2E | `tests/web/components.test.tsx`, `tests/e2e/autocare.spec.ts` |
| **AC-06** | Cálculo de `avg_km_per_day` (fallback 35 km/día + cálculo real) y semáforo (`OK` / `DUE_SOON` <= 500 km o <= 15 días / `OVERDUE`) | Unit + Integration + Web + E2E | `tests/api/unit/preventive.test.ts`, `tests/api/integration/api.test.ts`, `tests/web/components.test.tsx`, `tests/e2e/autocare.spec.ts` |
| **AC-07** | Completado de plan (`was_on_time`, historial y recálculo de `next_due_km`/`next_due_date`) | Unit + Integration + E2E | `tests/api/unit/preventive.test.ts`, `tests/api/integration/api.test.ts`, `tests/e2e/autocare.spec.ts` |
| **AC-08** | Exportación de calendario iCalendar `.ics` conforme a RFC 5545 | Unit + Integration + E2E | `tests/api/unit/security-and-exports.test.ts`, `tests/api/integration/api.test.ts`, `tests/e2e/autocare.spec.ts` |
| **AC-09** | Evaluación de recordatorios con deduplicación estricta por `dedup_key` | Unit + Integration + E2E | `tests/api/unit/preventive.test.ts`, `tests/api/integration/api.test.ts`, `tests/e2e/autocare.spec.ts` |
| **AC-10** | Registro de gastos directos y almacenamiento/descarga de comprobante | Integration + E2E | `tests/api/integration/api.test.ts`, `tests/e2e/autocare.spec.ts` |
| **AC-11** | Dashboard KPIs (`health_score_pct`, `total_spent`, `cost_per_km`, `compliance_rate_pct`) y gráficas | Unit + Integration + Web + E2E | `tests/api/unit/preventive.test.ts`, `tests/api/integration/api.test.ts`, `tests/web/components.test.tsx`, `tests/e2e/autocare.spec.ts` |
| **AC-12** | Exportación CSV segura (neutralización `=cmd...`) y PDF binario válido (`%PDF-`) con PDFKit | Unit + Integration + E2E | `tests/api/unit/security-and-exports.test.ts`, `tests/api/integration/api.test.ts`, `tests/e2e/autocare.spec.ts` |
| **AC-13** | Instalabilidad PWA (`manifest.webmanifest`, `sw.js`) y build productivo Vite | Build + Web | `vite.config.ts` (`npm run build:web`), `src/web/public/manifest.webmanifest`, `src/web/public/sw.js` |
| **AC-14** | Asistente preventivo IA + Servidor MCP con defensa anti-Prompt-Injection (`blocked: true`) | Unit + Integration + Web + E2E | `tests/api/unit/security-and-exports.test.ts`, `tests/api/integration/api.test.ts`, `tests/web/components.test.tsx`, `tests/e2e/autocare.spec.ts` |

---

## 3. Cobertura de Reglas de Negocio (`RN-01` – `RN-10`)

| Regla | Función / Módulo de Dominio | Prueba Unitaria | Prueba de Integración / E2E |
| :--- | :--- | :--- | :--- |
| **RN-01** | `validateMonotonicOdometer` (`src/api/domain/preventive.ts`) | `tests/api/unit/preventive.test.ts` | `tests/api/integration/api.test.ts`, `tests/e2e/autocare.spec.ts` |
| **RN-02** | `STANDARD_DEFAULT_PLANS`, `resolvePlanSchedule` | `tests/api/unit/preventive.test.ts` | `tests/api/integration/api.test.ts` |
| **RN-03** | `resolvePlanSchedule`, `addMonthsUtc` | `tests/api/unit/preventive.test.ts` | `tests/api/integration/api.test.ts` |
| **RN-04** | `calculateAvgKmPerDay`, `evaluatePlan` | `tests/api/unit/preventive.test.ts` | `tests/api/integration/api.test.ts` |
| **RN-05** | `evaluatePlan` (bordes 500 km y 15 días) | `tests/api/unit/preventive.test.ts` | `tests/api/integration/api.test.ts`, `tests/e2e/autocare.spec.ts` |
| **RN-06** | `buildDedupKey` + `notifications_log` `UNIQUE` | `tests/api/unit/preventive.test.ts` | `tests/api/integration/api.test.ts`, `tests/e2e/autocare.spec.ts` |
| **RN-07** | `computeCompletedPlanUpdate` + transacción SQL | `tests/api/unit/preventive.test.ts` | `tests/api/integration/api.test.ts`, `tests/e2e/autocare.spec.ts` |
| **RN-08** | `calculateHealthScorePct`, `calculateDashboardAnalytics` | `tests/api/unit/preventive.test.ts` | `tests/api/integration/api.test.ts`, `tests/e2e/autocare.spec.ts` |
| **RN-09** | `hashPassword`, `signJwt`, `verifyJwt`, `neutralizeCsvCell` | `tests/api/unit/security-and-exports.test.ts` | `tests/api/integration/api.test.ts` |
| **RN-10** | `inspectPromptSafety`, `wrapUntrustedQuery`, `sanitizeAssistantOutput`, `createAutoCareMcpServer` | `tests/api/unit/security-and-exports.test.ts` | `tests/api/integration/api.test.ts`, `tests/e2e/autocare.spec.ts` |
