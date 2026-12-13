# AI Development Log (`docs/ai-log.md`)

> **Proyecto:** AutoCare Preventivo  
> **Curso:** Tópicos Especiales II (U.T.P. - F.I.S.C. @ 1GS-241 II 2026) — Prof. Regis Rivera  
> **Directora del Proyecto (Humano):** Isabella Linares (`rilisabella@gmail.com`)  
> **Enfoque:** Desarrollo asistido por Multiagentes bajo metodologías **ODD** (Outcome-Driven Development) y **SDD** (Spec-Driven Development)

---

## 1. Arquitectura Multiagente Aplicada

Isabella Linares asumió el rol de **Directora de Proyecto / Product Lead**, definiendo el problema, el resultado esperado de la Fase 2, el diagrama de arquitectura de alto nivel y las decisiones de aprobación de cada rama/PR. Para acelerar el ciclo completo sin sacrificar calidad, orquestó 4 agentes especializados con propiedad de archivos disjunta y commits identificables en Git:

| Agente | Rol | Propiedad de Archivos | Rama de Trabajo |
| :--- | :--- | :--- | :--- |
| **Coordinator (Antigravity)** | Orquestación, bootstrap, revisión, merges a `develop`/`main` y verificación integral | Raíz (`package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `docker-compose.yml`) | `main`, `develop` |
| **`spec_architect`** | Arquitecto & Especificador ODD/SDD | `AGENTS.md`, `specs/*`, `docs/decisions.md`, `docs/architecture-comparison.md`, `.agents/skills/*` | `docs/sdd-specs` |
| **`backend_engineer`** | Ingeniero Backend, BD Dual, Reportes & MCP | `db/migrations/*`, `src/api/*`, `src/mcp/*`, `scripts/start-demo.mjs` | `feat/backend-core-mcp` |
| **`frontend_engineer`** | Ingeniero Frontend PWA & Dashboards Recharts | `src/web/*` | `feat/frontend-pwa-dashboards` |
| **`qa_devops_engineer`** | Ingeniero QA, Seguridad, CI/CD & Trazabilidad | `tests/*`, `.github/*`, `docs/traceability.md`, `docs/testing.md`, `docs/ai-log.md`, `CHANGELOG.md`, `README.md` | `test/qa-ci-e2e` |

---

## 2. Bitácora Cronológica de Interacciones, Resultados y Decisiones

| Fecha (America/Panama) | Fase | Actor / Agente | Solicitud / Prompt Resumido | Resultado Observado | Decisión Humana y Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-12-13 | Descubrimiento y Arranque | **Isabella Linares** + **Coordinator** | Revisar guía `DSaIA-ProyectoFinal-1GS241.pdf`, respuesta de Fase 2 (ODD) y diagrama de arquitectura (`image.png`); confirmar ejecución individual, conexión GitHub y modo PGlite + Postgres. | Validado el entorno local (Node 24.19.0, npm 11.17.0, Python 3.14.7, Git 2.55.0, gh 2.103.3; sin Docker local). Inicializado repositorio `autocare-preventivo`, instaladas 330 dependencias (0 vulnerabilidades) y descargado Chromium para Playwright. | **Decisión de Isabella:** ejecución individual dirigiendo multiagentes, BD dual PGlite/Postgres para demo sin Docker y cobertura completa de temas del semestre. |
| 2026-12-13 | ODD / SDD & Skills | **`spec_architect`** | Generar ODD (`outcomes.md`), SDD (`requirements.md`, `business-rules.md`, `architecture.md`, `data-model.md`, `api.md`, `acceptance-criteria.md`, `implementation-plan.md`), comparación de arquitectura, ADRs y Skills Markdown. | Creados 14 documentos consistentes y trazables (`O1–O4 -> RF-01..10 -> RN-01..10 -> AC-01..14`). Documentadas Arquitectura Original (Fase 2) vs Final (adaptadores duales + MCP + defensa prompt injection). | **Aprobado por Isabella:** integrado en `develop` desde `docs/sdd-specs` (PR #1). |
| 2026-12-13 | Backend, DB & MCP | **`backend_engineer`** | Implementar esquema SQL PostgreSQL, adaptador dual PGlite/pg, seguridad Argon2id/JWT/CSRF/Zod, motor preventivo `RN-01..08`, `.ics`, reportes CSV/PDFKit, defensa 5 capas anti-prompt-injection y servidor MCP. | Implementado backend modular bajo `strict: true` + `erasableSyntaxOnly: true`. Verificado `npm run typecheck` (0 errores), `db:migrate`, `db:seed` idempotente, MCP `listTools` (8 herramientas) y 13 pruebas de humo sobre PGlite `memory://`. | **Aprobado por Isabella:** integrado en `develop` desde `feat/backend-core-mcp` (PR #2). |
| 2026-12-13 | Frontend PWA & Dashboards | **`frontend_engineer`** | Construir PWA responsiva en React 19 + Tailwind v4 + Recharts con acceso demo, odómetro en 1 clic, semáforo verde/amarillo/rojo, descarga PDF/CSV, `.ics`, notificaciones y prueba en vivo de Prompt Injection. | Implementados 23 archivos en `src/web/` con `manifest.webmanifest` y `sw.js`. Verificado `npm run build:web` (426 ms, 0 errores). | **Aprobado por Isabella:** integrado en `develop` desde `feat/frontend-pwa-dashboards` (PR #3). |
| 2026-12-13 | QA, Seguridad & CI/CD | **`qa_devops_engineer`** + **Coordinator** | Crear suites unitarias, de integración, componentes web y E2E Playwright; CI GitHub Actions; plantillas Issue/PR; matriz de trazabilidad; README y CHANGELOG. | Creadas 4 suites automatizadas (`tests/api/unit`, `tests/api/integration`, `tests/web`, `tests/e2e`), `.github/workflows/ci.yml` y docs. Playwright E2E detectó y permitió corregir 3 fallos reales: (1) enlace IPv6 `::1` vs `127.0.0.1` en `playwright.config.ts`, (2) proxy `/api/` en `vite.config.ts` interceptando el módulo frontend `/api/client.ts` (corregido a `/api/v1/`), y (3) `useEffect` en `OdometerQuickCard.tsx` que limpiaba `successMsg` tras actualizar el odómetro. | **Verificado al 100% en ejecución real** (`typecheck`, `28` unitarias, `10` integración, `4` web, `vite build` y `1` E2E Chromium completa) e integrado en `develop` / `main`. |

---

## 3. Conceptos del Semestre Aplicados (Laboratorios 1–16)

1. **ODD & SDD (Lab 13):** `specs/outcomes.md` (Fase 2) y especificaciones formales antes del código.
2. **Arquitectura Multiagente con Roles y Skills (Labs Agentes, Skills y Lab 16):** 4 subagentes especializados + 3 archivos en `.agents/skills/*.md` + `AGENTS.md`.
3. **Modelado de Datos Relacional (Lab Modelado BD):** DDL PostgreSQL normalizado con integridad referencial, restricciones `CHECK` y claves `dedup_key UNIQUE`.
4. **Seguridad de Contraseñas y Sesión (Lab Contraseñas):** Hashing **Argon2id**, JWT firmado HMAC-SHA256 en cookies `HttpOnly`, validación **Zod v4** y protección **CSRF**.
5. **Defensa por Capas contra Prompt Injection (Lab 11):** `src/api/domain/prompt-guard.ts` con detección bilingüe ES/EN, delimitación `<untrusted_user_query>`, aislamiento de privilegios y validación estricta de salida.
6. **Protocolo MCP y LLMs Locales/Nube (Labs Local/Cloud & Lab 16):** Servidor MCP real en `src/mcp/server.ts` (`@modelcontextprotocol/sdk`) e integración opcional con **Ollama** local con fallback determinístico.
7. **Pruebas Automatizadas & CI/CD (Lab 16 & DevOps):** Vitest (unit, integration, web) + Playwright Chromium E2E + GitHub Actions.

---

## 4. Trazabilidad en GitHub (`isalinares/dsaia-proyectofinal-autocare`)

- **Repositorio:** `https://github.com/isalinares/dsaia-proyectofinal-autocare`
- **Issues registrados y cerrados:** `#1` (ODD/SDD), `#2` (Backend/DB/MCP), `#3` (Frontend/PWA), `#4` (QA/Security/CI), `#5` (Release & Guía de Presentación)
- **Ramas por agente:** `docs/sdd-specs`, `feat/backend-core-mcp`, `feat/frontend-pwa-dashboards`, `test/qa-ci-e2e`, `fix/e2e-proxy-odometer`, integradas hacia `develop` y `main` (tag `v1.0.0`).
