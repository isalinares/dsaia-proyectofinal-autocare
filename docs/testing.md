# Estrategia y Evidencia de Pruebas (`docs/testing.md`)

> **Proyecto:** AutoCare Preventivo  
> **Herramientas:** Vitest 5 (`unit`, `integration`, `web`), Testing Library, Playwright 1.64 (`chromium`), TypeScript 7 (`tsc --noEmit`)

---

## 1. Niveles de Prueba

| Nivel | Proyecto / Comando | Alcance y Entorno | Archivos de Prueba |
| :--- | :--- | :--- | :--- |
| **Tipado Estático** | `npm run typecheck` | Verificación estricta de `src/api`, `src/mcp`, `src/web` y `tests/` (`strict`, `noUncheckedIndexedAccess`, `erasableSyntaxOnly`) | `tsconfig.json` |
| **Unitarias** | `npm run test:unit` | Reglas puras `RN-01..RN-10`, bordes de semáforo (`500 km` / `15 días`), proyección `avg_km_per_day`, deduplicación, RFC 5545 `.ics`, CSV anti-injection, Argon2id/JWT y `prompt-guard` | `tests/api/unit/preventive.test.ts`, `tests/api/unit/security-and-exports.test.ts` |
| **Integración API + BD** | `npm run test:integration` | Fastify `buildApp` contra PGlite real (`memory://`) con migraciones y seed: auth/cookies/CSRF, CRUD vehículos + 5 planes, odómetro monotónico y correcciones, completado de plan, `.ics`, recordatorios sin duplicados, dashboard KPIs, exportación CSV/PDFKit, bloqueo Prompt Injection y aislamiento multiusuario | `tests/api/integration/api.test.ts` |
| **Componentes Web** | `npm run test:web` | Renderizado e interacción en `jsdom` (`AuthScreen`, `OdometerQuickCard`, `TrafficLightPlans`, `AssistantPanel`) | `tests/web/components.test.tsx` |
| **End-to-End (E2E)** | `npm run test:e2e` | Navegador real Chromium contra API (`3100`) + Vite (`5174`) con base aislada `./data/autocare-e2e`: acceso demo, actualización rápida de odómetro, semáforo y registro de servicio, evaluación de alertas, gráficas/reportes y prueba en vivo de bloqueo Prompt Injection | `tests/e2e/autocare.spec.ts`, `tests/e2e/global-setup.ts` |

---

## 2. Comandos de Ejecución Local y en CI

```bash
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:web
npm run build:web
npm run test:e2e
```

Todos estos pasos se ejecutan automáticamente en [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) en cada `push` y `pull_request` hacia `main`.
