# AGENTS.md — Guía de Coordinación Multiagente para AutoCare Preventivo

> **Curso:** Tópicos Especiales II (U.T.P. - F.I.S.C. @ 1GS-241 II 2026) — Prof. Regis Rivera  
> **Directora del Proyecto (Humano):** Isabella Linares  
> **Metodología:** Outcome-Driven Development (ODD) + Spec-Driven Development (SDD)  
> **Repositorio:** `autocare-preventivo`

---

## 1. Propósito del Archivo

Este documento define las reglas de gobierno, propiedad exclusiva de archivos, flujo de ramas Git, convenciones de commits y protocolos de verificación obligatoria para el equipo multiagente de **AutoCare Preventivo**, dirigido por la Directora del Proyecto (Isabella Linares).

Ningún agente debe improvisar requisitos ni modificar archivos fuera de su ámbito asignado sin autorización explícita de la Directora del Proyecto.

---

## 2. Roles del Equipo Multiagente y Propiedad de Archivos

| Agente | Rol Principal | Archivos de Propiedad Exclusiva | Restricciones Estrictas |
| :--- | :--- | :--- | :--- |
| **`spec_architect`** | Arquitecto & Especificador ODD/SDD | `AGENTS.md`, `specs/*.md`, `docs/decisions.md`, `docs/architecture-comparison.md`, `.agents/skills/*.md` | **NO** modifica código en `src/` ni pruebas en `tests/`. |
| **`backend_engineer`** | Ingeniero Backend, BD, Motor Preventivo, Seguridad & MCP | `src/api/**`, `src/mcp/**`, `src/shared/**` (contratos/esquemas compartidos si aplica), `scripts/**` | Debe seguir estrictamente `specs/api.md`, `specs/data-model.md` y `specs/business-rules.md`. **NO** edita `specs/` ni `src/web/`. |
| **`frontend_engineer`** | Ingeniero Frontend PWA, Dashboards & UX | `src/web/**`, `public/**` (si aplica) | Consume únicamente los endpoints documentados en `specs/api.md`. **NO** edita `src/api/` ni `specs/`. |
| **`qa_devops_engineer`** | Ingeniero QA, Testing, CI/CD & DevOps | `tests/**`, `.github/workflows/**`, `playwright.config.ts`, `vitest.config.ts`, `docker-compose.yml`, `README.md` | Valida todos los `AC-01..AC-14` de `specs/acceptance-criteria.md`. **NO** altera lógica de negocio para forzar tests verdes. |

> **Nota sobre configuración raíz:** `package.json`, `tsconfig.json`, `.env.example`, `vite.config.ts` son compartidos bajo coordinación de la Directora del Proyecto y `qa_devops_engineer` / `backend_engineer` según corresponda.

---

## 3. Regla de Lectura Previa Obligatoria (SDD First)

Antes de escribir o modificar una sola línea de código o prueba, **todo agente debe leer** en este orden:
1. `AGENTS.md` (este archivo).
2. `specs/outcomes.md` y `specs/requirements.md`.
3. `specs/business-rules.md` (especialmente RN-01 a RN-10).
4. `specs/data-model.md` y `specs/api.md`.
5. `specs/acceptance-criteria.md`.
6. Los skills relevantes en `.agents/skills/`:
   - `.agents/skills/preventive-engine.md`
   - `.agents/skills/sdd-compliance.md`
   - `.agents/skills/security-prompt-guard.md`

Si un agente detecta una ambigüedad o contradicción entre la especificación y la implementación, **debe reportarlo al agente director / humano** antes de tomar atajos o inventar campos fuera de contrato.

---

## 4. Flujo de Ramas Git y Convención de Commits

### 4.1 Estructura de Ramas
- `main`: Rama estable de producción/entrega académica. Solo recibe merges desde `develop` (o hotfixes aprobados) tras pasar la suite completa (`typecheck`, `test`, `test:e2e`, `build:web`).
- `develop`: Rama de integración continua donde convergen las ramas de funcionalidad de los agentes.
- `feat/<area>-<descripcion-corta>`: Ramas de trabajo por tarea/issue:
  - `feat/specs-odd-sdd` (`spec_architect`)
  - `feat/api-core-engine` (`backend_engineer`)
  - `feat/mcp-assistant-security` (`backend_engineer`)
  - `feat/web-pwa-dashboard` (`frontend_engineer`)
  - `feat/qa-test-suite-ci` (`qa_devops_engineer`)

### 4.2 Convención de Commits Identificables
Todo commit debe identificar al agente autor mediante el prefijo `[Agent: <nombre>]` seguido de Conventional Commits:

```text
[Agent: spec_architect] docs(specs): define ODD outcomes, SDD contracts and MCP security rules
[Agent: backend_engineer] feat(api): implement odometer monotonic validation and preventive engine
[Agent: frontend_engineer] feat(web): build vehicle health dashboard with Recharts KPIs
[Agent: qa_devops_engineer] test(e2e): add Playwright acceptance flows for AC-01 to AC-14
```

### 4.3 Trazabilidad con Issues y Criterios de Aceptación
Cada commit o PR hacia `develop` debe referenciar los IDs aplicables (`O1-O4`, `RF-01..RF-10`, `RN-01..RN-10`, `AC-01..AC-14`) en el cuerpo del mensaje.

---

## 5. Regla de Verificación Obligatoria (Verification Gate)

Ninguna tarea se considera terminada por declaraciones verbales. Todo agente debe ejecutar y verificar evidencia real antes de reportar finalización:

| Agente | Verificación Mínima Requerida |
| :--- | :--- |
| `spec_architect` | Revisión cruzada de consistencia entre `outcomes.md`, `requirements.md`, `business-rules.md`, `data-model.md`, `api.md`, `acceptance-criteria.md` y diagramas Mermaid válidos. |
| `backend_engineer` | `npm run typecheck`, `npm run test:unit`, `npm run test:integration`, verificación de arranque de `src/api/server.ts` y `src/mcp/server.ts` con `PGlite`. |
| `frontend_engineer` | `npm run typecheck`, `npm run test:web`, `npm run build:web` sin errores ni warnings bloqueantes de TS. |
| `qa_devops_engineer` | `npm run typecheck`, `npm test` (unit + integration + web), `npm run test:e2e` (Playwright headless), `npm run build:web`. |

---

## 6. Reglas Transversales No Negociables

1. **Idioma del dominio y documentación:** Español técnico claro en UI, documentación y mensajes de negocio; identificadores de código, SQL y rutas REST en inglés consistente con `specs/api.md` y `specs/data-model.md`.
2. **Seguridad por diseño:** Contraseñas con **Argon2id**, sesiones JWT en cookie `HttpOnly` + protección CSRF (`double-submit` / header `X-CSRF-Token`), validación estricta con **Zod** en cada frontera, y aislamiento estricto por `user_id`.
3. **Defensa Anti-Prompt-Injection:** El asistente preventivo IA y el servidor MCP deben aplicar sanitización, delimitación estructural de datos de usuario y validación estricta de salidas/herramientas conforme a `RN-10` y `.agents/skills/security-prompt-guard.md`.
4. **Cero secretos en el repositorio:** Nunca versionar `.env`, llaves privadas reales ni datos sensibles en logs.
5. **Resiliencia local y en la nube:** La aplicación debe arrancar en modo cero-fricción con **PGlite** embebido (`DB_DRIVER=pglite`) y también soportar **PostgreSQL** (`DB_DRIVER=postgres` vía Docker/Cloud) sin cambiar la lógica de negocio.
