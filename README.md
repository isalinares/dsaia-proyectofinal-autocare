# AutoCare Preventivo

> **Plataforma web PWA de mantenimiento vehicular preventivo, analítica financiera y asistente IA seguro**  
> **Curso:** Tópicos Especiales II (U.T.P. - F.I.S.C. @ 1GS-241 II 2026) — Prof. Regis Rivera  
> **Directora del Proyecto:** Isabella Linares  
> **Metodología:** Outcome-Driven Development (ODD) + Spec-Driven Development (SDD) + Arquitectura Multiagente

---

## 1. Propuesta de Valor y Funcionalidades Clave

**AutoCare Preventivo** transforma el cuidado del vehículo de **reactivo** a **preventivo y basado en datos**:

- **Registro de Odómetro en 1 Clic (`RN-01`):** Actualización instantánea desde el panel principal con atajos (`+100`, `+500`, `+1000`), validación monotónica estricta (`422 ODOMETER_REGRESSION`) y correcciones auditadas (`is_correction` + `correction_reason`).
- **Motor Preventivo Dual (`RN-02`–`RN-05`):**
  - Reglas por **kilometraje** (aceite cada 5,000 km, rotación cada 10,000 km, frenos cada 15,000 km), **fecha fija** (seguro anual, placa/revisado anual) y **mixtas** (`both`).
  - Proyección dinámica de fecha estimada según el ritmo real de conducción (`avg_km_per_day`, acotado a `[5, 500]` km/día con fallback estándar de `35 km/día`).
  - **Semáforo preventivo:** `OK` (Verde), `DUE_SOON` (Amarillo, `<= 500 km` o `<= 15 días`) y `OVERDUE` (Rojo).
- **Recordatorios sin Duplicados y Calendario `.ics` (`RN-06`, `AC-08`):** Evaluación bajo demanda/programada con deduplicación idempotente en PostgreSQL mediante `dedup_key UNIQUE`, más exportación estándar **iCalendar (`.ics`, RFC 5545)** para cada plan.
- **Analítica de Salud, Costos y Reportes (`RN-08`, `AC-11`, `AC-12`):**
  - KPIs en vivo: **Salud Preventiva (%)**, **Costo por Kilómetro (`$/km`)**, **Gasto Total Acumulado** y **Tasa de Cumplimiento (%)**.
  - Gráficas interactivas con **Recharts** (gasto mensual, distribución por categoría y evolución histórica del odómetro).
  - Exportación descargable en **CSV** (RFC 4180 con neutralización anti-CSV-injection `'=`, `'+`, `'-`, `'@`) y **PDF** binario nativo con **PDFKit**.
  - Adjunto de comprobantes/facturas con almacenamiento dual (local `./uploads` o interfaz S3).
- **Asistente Preventivo IA + Servidor MCP Seguro (`RN-10`, `AC-14`):**
  - Defensa en **5 capas** contra ataques de **Prompt Injection** en español e inglés (`inspectPromptSafety`, delimitadores `<untrusted_user_query>`, separación de privilegios, validación Zod de salida y respaldo determinístico).
  - Servidor **MCP** (`@modelcontextprotocol/sdk` sobre `stdio`) con herramientas acotadas por `userId`.
- **PWA Instalable y Cero Fricción (`D01`):** Funciona inmediatamente con **PGlite** embebido (SQL PostgreSQL real en WebAssembly sin requerir Docker) y también con **PostgreSQL 17 + Redis** mediante `docker-compose.yml`.

---

## 2. Arquitectura del Sistema

```mermaid
flowchart TB
    subgraph Client["Capa 1: Cliente PWA & MCP"]
        WEB["React 19 + TypeScript + Vite + Tailwind v4\nRecharts + PWA (manifest + sw.js)"]
        MCP_C["Clientes / Agentes MCP"]
    end

    subgraph Gateway["Capa 2: API Gateway & Protocolo MCP"]
        API["Fastify 5 + Zod 4\nArgon2id + Cookie HttpOnly JWT + CSRF"]
        MCP_S["Servidor MCP (src/mcp/server.ts)\nHerramientas acotadas por userId"]
    end

    subgraph Domain["Capa 3: Dominio Puro, Reportes & IA Segura"]
        ENG["Motor Preventivo Puro (src/api/domain/)\nRN-01..RN-08 + Calendario .ics"]
        RPT["PDFKit + CSV Anti-Injection"]
        AI["Asistente Preventivo\nDefensa 5 Capas + Ollama Opcional"]
    end

    subgraph Infra["Capa 4: Adaptadores Duales"]
        DB["BD Dual: PGlite Embebido (default) | PostgreSQL 17"]
        ST["Storage Dual: Local ./uploads | S3 Opcional"]
        NT["Recordatorios: Simulado en BD | SMTP"]
    end

    WEB --> API
    MCP_C --> MCP_S
    API --> ENG
    API --> RPT
    API --> AI
    MCP_S --> ENG
    MCP_S --> AI
    ENG --> DB
    RPT --> DB
    API --> ST
    ENG --> NT
```

Para la comparación detallada entre el diseño conceptual de Fase 2 y la implementación final, consulta [`docs/architecture-comparison.md`](docs/architecture-comparison.md) y [`docs/decisions.md`](docs/decisions.md).

---

## 3. Arranque Rápido (Demo en 1 Comando)

### Requisitos Previos
- **Node.js >= 24 < 25** (ver `.node-version`)
- **npm** (incluido con Node.js)
- *(Opcional)* Docker Desktop si deseas usar PostgreSQL 17 y Redis externos vía `docker-compose.yml`.

### Instalación y Ejecución Inmediata (PGlite embebido, sin Docker)

```bash
npm ci --ignore-scripts
npm run demo
```

El comando `npm run demo` ejecuta automáticamente:
1. Migraciones SQL (`db/migrations/001_init.sql`) sobre PGlite.
2. Carga idempotente de datos semilla realistas (`src/api/db/seed.ts`).
3. Arranque conjunto de la API Fastify (`http://127.0.0.1:3000/api/v1/health`) y el servidor Vite (`http://127.0.0.1:5173`).

### Credenciales Demo Precargadas
- **Botón en UI:** `"Entrar con cuenta Demo (Isabella)"`
- **Usuario Principal:** `isabella@autocare.local` / `AutoCare2026!` *(2 vehículos: Toyota Corolla Cross 2023 y Kia Sportage 2021, planes en estado `OK`, `DUE_SOON` y `OVERDUE`, historial de 9 servicios y alertas iniciales)*
- **Usuario Secundario (para pruebas de aislamiento):** `demo2@autocare.local` / `AutoCare2026!`

### Ejecución con PostgreSQL 17 + Redis (Docker Compose)

```bash
cp .env.example .env
# Editar .env: DB_DRIVER=postgres
docker compose up -d
npm run db:migrate
npm run db:seed
npm run demo
```

---

## 4. Comandos de Verificación y Pruebas

| Comando | Descripción |
| :--- | :--- |
| `npm run typecheck` | Verificación estricta de tipos TypeScript (`tsc --noEmit`) |
| `npm run test:unit` | Pruebas unitarias del motor preventivo, Argon2id, JWT, CSV, `.ics` y anti-Prompt-Injection |
| `npm run test:integration` | Pruebas de integración contra Fastify real + PGlite en memoria (`memory://`) + servidor MCP |
| `npm run test:web` | Pruebas de componentes React con Vitest + jsdom + React Testing Library |
| `npm test` | Ejecuta todos los proyectos Vitest (`unit`, `integration`, `web`) |
| `npm run build:web` | Compila el bundle productivo de la PWA en `dist/web/` |
| `npm run test:e2e` | Ejecuta el flujo End-to-End en navegador real Chromium con Playwright |
| `npm run mcp:start` | Inicia el servidor MCP (`stdio`) de AutoCare Preventivo |

> Si ejecutas `npm run test:e2e` por primera vez en un entorno limpio, instala Chromium con `npx playwright install chromium`.

---

## 5. Seguridad Implementada

- **Hashing de contraseñas:** **Argon2id** (`@node-rs/argon2`).
- **Sesiones y CSRF:** JWT firmado (HS256) en cookie `HttpOnly` (`autocare_session`, `SameSite=Lax`) acompañado de protección CSRF (`autocare_csrf` + header `X-CSRF-Token`) en todas las mutaciones.
- **Aislamiento multi-usuario (`RN-09`):** Todas las consultas SQL y herramientas MCP filtran estrictamente por `user_id`, devolviendo `404` ante intentos de acceso cruzado.
- **Validación de contratos:** Esquemas **Zod v4** en todas las rutas REST y herramientas MCP.
- **Protección CSV Injection:** Neutralización con apóstrofe (`'`) de celdas que inicien con `=`, `+`, `-`, `@`, `\t` o `\r`.
- **Defensa Anti-Prompt-Injection (`RN-10`):** Detección multilenguaje (ES/EN) de anulación de instrucciones, exfiltración de secretos/prompt, SQL/acceso cruzado y ruptura de delimitadores XML (`<untrusted_user_query>`), además de sanitización de salida.

---

## 6. Servidor MCP (`src/mcp/server.ts`)

El servidor MCP expone herramientas tipadas con Zod y acotadas por `userId`:
- `get_vehicle_preventive_status` / `get_vehicle_status`: Estado del vehículo, salud porcentual y semáforo de planes.
- `project_next_maintenance` / `list_due_plans`: Proyecciones de próximo vencimiento según `avg_km_per_day`.
- `log_odometer_reading` / `register_odometer_reading`: Registro monotónico de odómetro con inspección de seguridad en `correction_reason`.
- `get_cost_summary`: KPIs financieros y desglose mensual/categoría.
- `evaluate_due_alerts`: Evaluación idempotente de recordatorios deduplicados.

---

## 7. Estructura del Repositorio

```text
autocare-preventivo/
├── .agents/skills/          # Skills técnicos de dominio, SDD y seguridad IA
├── .github/                 # CI/CD (ci.yml) y plantillas de Issues / PR
├── db/migrations/           # Migraciones SQL PostgreSQL / PGlite
├── docs/                    # Comparación arquitectónica, ADRs, AI log, testing y trazabilidad
├── scripts/                 # Arranque integrado `npm run demo`
├── specs/                   # Especificaciones ODD/SDD (outcomes, RF/RNF, RN, BD, API, AC)
├── src/
│   ├── api/                 # Backend Fastify, dominio puro, repositorios, seguridad y servicios
│   ├── mcp/                 # Servidor MCP (@modelcontextprotocol/sdk)
│   └── web/                 # Frontend React 19 + Vite + Tailwind v4 + Recharts + PWA
├── tests/
│   ├── api/unit/            # Pruebas unitarias puras
│   ├── api/integration/     # Pruebas de integración API + PGlite + MCP
│   ├── web/                 # Pruebas de componentes React
│   └── e2e/                 # Pruebas End-to-End con Playwright Chromium
├── CHANGELOG.md
├── AGENTS.md
└── README.md
```
