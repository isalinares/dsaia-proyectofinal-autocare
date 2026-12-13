# Changelog

Todos los cambios notables de **AutoCare Preventivo** se documentan en este archivo siguiendo el estándar [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Semantic Versioning](https://semver.org/lang/es/).

## [1.0.0] - 2026-12-13

### Added
- **Especificación ODD & SDD (`specs/`, `docs/`, `.agents/skills/`):**
  - Definición completa de Outcomes (`O1`–`O4`), Requisitos (`RF-01`–`RF-10`, `RNF-01`–`RNF-07`), Reglas de Negocio (`RN-01`–`RN-10`), Modelo de Datos PostgreSQL, Contrato REST `/api/v1`, Criterios de Aceptación (`AC-01`–`AC-14`), comparación arquitectónica y ADRs (`D01`–`D10`).
- **Backend REST API, Motor Preventivo & Seguridad (`src/api/`):**
  - Adaptador dual de base de datos **PGlite** embebido (`@electric-sql/pglite`, cero dependencias externas) y **PostgreSQL 17** (`pg`).
  - Migraciones SQL idempotentes (`db/migrations/001_init.sql`) y datos semilla realistas (`isabella@autocare.local`, `demo2@autocare.local`).
  - Autenticación con **Argon2id** (`@node-rs/argon2`), sesiones JWT HS256 en cookies `HttpOnly` y protección CSRF (`X-CSRF-Token`).
  - Motor preventivo puro (`RN-01`–`RN-08`): validación monotónica de odómetro con correcciones explícitas, cálculo dinámico de `avg_km_per_day` (con fallback `35 km/día`), semáforo `OK` / `DUE_SOON` / `OVERDUE`, completado transaccional con recálculo del siguiente ciclo y deduplicación estricta por `dedup_key`.
  - Exportación iCalendar `.ics` (RFC 5545), exportación CSV con neutralización anti-CSV-injection (`RN-09`) y generación de reportes PDF binarios con **PDFKit**.
  - Almacenamiento dual de comprobantes (`./uploads` local o interfaz S3) y endpoint de salud `/api/v1/health`.
- **Asistente Preventivo IA & Servidor MCP (`src/mcp/server.ts`, `src/api/domain/prompt-guard.ts`):**
  - Defensa en 5 capas contra Prompt Injection en español e inglés (`inspectPromptSafety`, `wrapUntrustedQuery`, `sanitizeAssistantOutput`) con respaldo determinístico y soporte opcional de Ollama.
  - Servidor MCP (`@modelcontextprotocol/sdk` sobre `stdio`) con herramientas acotadas por `userId` y validación Zod v4.
- **Frontend PWA & Analítica Visual (`src/web/`):**
  - Interfaz responsiva en React 19, TypeScript, Vite y Tailwind CSS v4.
  - Acceso demo en 1 clic (`isabella@autocare.local`), actualización de odómetro en 1 clic (`OdometerQuickCard`), semáforo preventivo interactivo (`TrafficLightPlans`), modales de vehículos/planes/servicios, centro de notificaciones (`NotificationsPanel`), gráficas Recharts (`AnalyticsDashboard`), panel de asistente IA seguro (`AssistantPanel`) y soporte PWA (`manifest.webmanifest`, `sw.js`).
- **QA, CI/CD y Documentación (`tests/`, `.github/`, `docs/`, `README.md`):**
  - Suite automatizada de pruebas unitarias, de integración (PGlite `memory://` + MCP), de componentes Web (React Testing Library) y End-to-End (Playwright Chromium).
  - Pipeline de CI en GitHub Actions (`.github/workflows/ci.yml`), plantillas de Issues/PR, matriz de trazabilidad (`docs/traceability.md`), guía de pruebas (`docs/testing.md`) y bitácora multiagente (`docs/ai-log.md`).
