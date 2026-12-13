# Plan de Implementación Multiagente (`specs/implementation-plan.md`)

> **Proyecto:** AutoCare Preventivo  
> **Directora:** Isabella Linares  
> **Metodología:** Ejecución secuencial-paralela guiada por Especificación (`SDD`) y Criterios de Aceptación (`AC-01`..`AC-14`).

---

## Fase 1 — Especificación ODD/SDD y Gobierno (`spec_architect`)
- **Rama:** `feat/specs-odd-sdd`
- **Entregables:**
  - `AGENTS.md` (reglas, propiedad, flujo Git, commits `[Agent: ...]`).
  - `specs/outcomes.md`, `specs/requirements.md`, `specs/business-rules.md`.
  - `specs/architecture.md`, `specs/data-model.md`, `specs/api.md`.
  - `specs/acceptance-criteria.md`, `specs/implementation-plan.md`.
  - `docs/decisions.md`, `docs/architecture-comparison.md`.
  - `.agents/skills/{preventive-engine,sdd-compliance,security-prompt-guard}.md`.
- **Criterio de Salida:** Consistencia verificada entre reglas `RN-01..RN-10`, tablas SQL y contrato `/api/v1`.

---

## Fase 2 — Núcleo Backend, BD Dual, Motor Preventivo y MCP (`backend_engineer`)
- **Rama:** `feat/api-core-engine` y `feat/mcp-assistant-security`
- **Issues / Tareas:**
  1. **BE-01 — Infraestructura DB Dual y Migraciones:** Implementar `src/api/db/` con adaptador unificado para `@electric-sql/pglite` y `pg`, migraciones SQL exactas de `specs/data-model.md`, `migrate-cli.ts` y `seed-cli.ts`.
  2. **BE-02 — Dominio Puro (`src/api/domain/`):** Implementar y exportar funciones puras para `RN-01..RN-08`, generador `.ics`, neutralizador CSV y guardia anti-prompt-injection (`RN-10`).
  3. **BE-03 — Auth & Seguridad (`src/api/middleware/` + `routes/auth.ts`):** Registro/login con Argon2id, JWT en cookie `HttpOnly`, CSRF double-submit, `GET /auth/me`, logging JSON estructurado y `GET /health`.
  4. **BE-04 — CRUD Vehículos, Odómetro, Planes, Servicios y Recordatorios:** Rutas `/vehicles`, `/odometer`, `/plans`, `/complete`, `/calendar.ics`, `/services`, `/reminders/evaluate`, `/notifications` con aislamiento `user_id` y almacenamiento local/S3.
  5. **BE-05 — Reportes & Asistente:** `/reports/dashboard`, `/reports/export.csv`, `/reports/export.pdf` (PDFKit) y `/assistant/advice` (defensa en capas + Ollama opcional + fallback determinístico).
  6. **BE-06 — Servidor MCP (`src/mcp/server.ts`):** Herramientas `get_vehicle_status`, `list_due_plans`, `get_cost_summary`, `register_odometer_reading` sobre `@modelcontextprotocol/sdk` (`stdio`).
  7. **BE-07 — Script Demo (`scripts/start-demo.mjs`):** Arranque cero-fricción con PGlite + seed automático.
- **Criterio de Salida:** `npm run typecheck`, `npm run test:unit`, `npm run test:integration` en verde.

---

## Fase 3 — Frontend PWA, Dashboards y UX 1-Clic (`frontend_engineer`)
- **Rama:** `feat/web-pwa-dashboard`
- **Issues / Tareas:**
  1. **FE-01 — Cliente HTTP y Sesión:** Cliente tipado en `src/web/api/` con manejo automático de cookies + header `X-CSRF-Token`, vistas Login/Registro y guardas de sesión.
  2. **FE-02 — Dashboard Principal y Odómetro 1-Clic:** Selector/alta de vehículos, tarjetas con semáforo (`OK`/`DUE_SOON`/`OVERDUE`), acción rápida de odómetro en 1 clic con soporte modal/inline de corrección (`is_correction`).
  3. **FE-03 — Gestión de Planes, Completado, `.ics` y Gastos:** Creación de planes por km/fecha, completado con costo/proveedor, descarga `.ics`, registro de gastos y subida de comprobantes.
  4. **FE-04 — Analítica Visual & Reportes:** Tarjetas KPI (`health_score_pct`, `total_spent`, `cost_per_km`, `compliance_rate_pct`), gráficas Recharts (gasto mensual y por categoría), botones de descarga CSV/PDF y centro de notificaciones.
  5. **FE-05 — Asistente Preventivo & PWA:** Panel de chat del asistente con visualización de bloqueos anti-inyección, `manifest.webmanifest`, `sw.js` e iconos.
- **Criterio de Salida:** `npm run typecheck`, `npm run test:web`, `npm run build:web` en verde.

---

## Fase 4 — Suite QA Completa, E2E y Entrega (`qa_devops_engineer`)
- **Rama:** `feat/qa-test-suite-ci`
- **Issues / Tareas:**
  1. **QA-01 — Tests Unitarios (`tests/api/unit/`):** Cobertura exhaustiva de `RN-01..RN-10` (odómetro, fallback 35 km/día, umbrales 500 km / 15 días, KPIs, `.ics`, CSV injection, prompt injection).
  2. **QA-02 — Tests de Integración (`tests/api/integration/`):** Pruebas contra Fastify + PGlite para todos los endpoints de `specs/api.md`, aislamiento `user_id`, CSRF, deduplicación `dedup_key` y PDF/CSV.
  3. **QA-03 — Tests Frontend (`tests/web/`):** Testing Library + Vitest para componentes clave (registro 1-clic, semáforo, dashboard, asistente).
  4. **QA-04 — Tests E2E (`tests/e2e/`):** Flujo completo en Playwright (`AC-01` a `AC-14`) con navegador Chromium real contra API + Vite.
  5. **QA-05 — Documentación Operativa & CI:** `.github/workflows/ci.yml` y `README.md` con guía de ejecución local, Docker y MCP.
- **Criterio de Salida:** `npm run typecheck && npm test && npm run test:e2e && npm run build:web` 100% aprobado antes de merge a `main`.
