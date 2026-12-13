# Arquitectura del Sistema (`specs/architecture.md`)

> **Proyecto:** AutoCare Preventivo  
> **Propiedad:** `spec_architect`  
> **Base:** Arquitectura en 4 capas presentada en Fase 2, evolucionada con adaptadores duales, servidor MCP y defensa anti-prompt-injection.

---

## 1. Visión Arquitectónica en 4 Capas

AutoCare Preventivo sigue una **arquitectura modular en 4 capas** con separación estricta de responsabilidades e inversión de dependencias en la capa de infraestructura:

1. **Capa 1 — Cliente & Experiencia (PWA / Web + Clientes MCP):**
   - SPA/PWA construida con **React 19 + TypeScript + Vite 6 + Tailwind CSS v4**.
   - Visualización de KPIs con **Recharts** e iconografía con **Lucide React**.
   - Soporte offline básico e instalabilidad mediante `manifest.webmanifest` y `sw.js`.
   - Consumo por agentes externos autorizados vía protocolo **MCP** (`stdio`).

2. **Capa 2 — API Gateway, Seguridad y Transporte (`Fastify 5 + Zod 4`):**
   - API REST bajo prefijo `/api/v1`.
   - Autenticación con **Argon2id** (`@node-rs/argon2`) + JWT en cookie `HttpOnly` (`@fastify/cookie`) + protección **CSRF** (`X-CSRF-Token`).
   - Validación de esquemas en frontera con **Zod v4**.
   - Middleware de logs estructurados JSON con `requestId`.

3. **Capa 3 — Dominio Preventivo, Servicios, Reportes e IA Segura:**
   - **Dominio puro (`src/api/domain/`):** validación monotónica de odómetro (`RN-01`), cálculo de intervalos (`RN-02`, `RN-03`), proyección dinámica `avg_km_per_day` (`RN-04`), semáforo (`RN-05`), KPIs (`RN-08`), generador `.ics`, neutralización CSV y guardián anti-prompt-injection (`RN-10`).
   - **Servicios transaccionales (`src/api/services/`):** orquestación de casos de uso, deduplicación de recordatorios (`RN-06`), generación de reportes **PDF** (`pdfkit`) y **CSV**, y asistente preventivo con fallback determinístico + Ollama opcional.
   - **Servidor MCP (`src/mcp/server.ts`):** expone herramientas de solo dominio acotadas por `user_id` mediante `@modelcontextprotocol/sdk`.

4. **Capa 4 — Datos, Colas y Adaptadores de Infraestructura Dual:**
   - **Base de datos relacional:** Abstracción `DbClient` con dos implementaciones intercambiables por `DB_DRIVER`:
     - `pglite`: `@electric-sql/pglite` embebido en disco (`./data/autocare-pg`) para arranque inmediato sin Docker.
     - `postgres`: `pg` Pool conectado a PostgreSQL 17 (Docker / Cloud).
   - **Planificador / Cola de recordatorios:** Planificador en memoria / endpoint `/reminders/evaluate` con adaptador opcional a **Redis**.
   - **Almacenamiento de comprobantes:** Sistema de archivos local (`./uploads`) con adaptador opcional compatible con **S3**.
   - **Notificaciones:** Modo `simulated` en `notifications_log` con soporte configurable a **SMTP / Resend / Push**.

---

## 2. Diagrama de Arquitectura Completa (4 Capas)

```mermaid
flowchart TB
    subgraph L1["Capa 1: Cliente PWA & Ecosistema MCP"]
        WEB["React 19 + TS + Vite + Tailwind v4\nRecharts + PWA (manifest + sw.js)"]
        MCP_CLIENT["Cliente MCP Externo\n(Inspector / IDE / Agente)"]
    end

    subgraph L2["Capa 2: Transporte, Seguridad y Validación"]
        API["Fastify 5 REST API (/api/v1)\nCookie HttpOnly JWT + CSRF + Zod 4"]
        MCP_SRV["Servidor MCP (@modelcontextprotocol/sdk)\nstdio + Zod + Guardrails"]
    end

    subgraph L3["Capa 3: Dominio Preventivo y Servicios"]
        DOM["Motor Preventivo Puro (RN-01 a RN-08)\nOdómetro, Proyección, Semáforo, KPIs, .ics"]
        RPT["Exportador Reportes\nPDFKit (PDF) + CSV Seguro"]
        GUARD["Defensa Anti-Prompt-Injection (RN-10)\nDetector + Delimitadores + Fallback"]
        LLM["Ollama Local (Opcional)\nRedacción Enriquecida"]
    end

    subgraph L4["Capa 4: Persistencia y Adaptadores Duales"]
        DB["Adaptador BD Dual\nPGlite Embebido | PostgreSQL 17"]
        QUEUE["Planificador Recordatorios\nEn Memoria | Redis Opcional"]
        STORE["Almacén Comprobantes\nLocal ./uploads | S3 Opcional"]
        NOTIF["Despacho Alertas\nSimulado | SMTP / Push"]
    end

    WEB -->|"HTTPS / JSON + Cookies"| API
    MCP_CLIENT -->|"JSON-RPC stdio"| MCP_SRV
    API --> DOM
    API --> RPT
    API --> GUARD
    MCP_SRV --> DOM
    MCP_SRV --> GUARD
    GUARD -->|"Contexto Delimitado"| LLM
    DOM --> DB
    RPT --> DB
    API --> STORE
    DOM --> QUEUE
    QUEUE --> NOTIF
    NOTIF --> DB
```

---

## 3. Flujo del Motor Preventivo (Odómetro -> Recordatorio)

```mermaid
sequenceDiagram
    actor U as Propietario
    participant UI as Web PWA
    participant API as Fastify API
    participant DOM as Motor Preventivo
    participant DB as PGlite / PostgreSQL

    U->>UI: Ingresa nuevo km (1 clic)
    UI->>API: POST /api/v1/vehicles/:id/odometer (reading_km + X-CSRF-Token)
    API->>DB: Consulta vehículo + historial lecturas (filtrado por user_id)
    API->>DOM: validateMonotonicOdometer(current_km, new_km, is_correction)
    alt Retroceso sin is_correction
        DOM-->>API: Error ODOMETER_REGRESSION
        API-->>UI: 422 Unprocessable Entity
    else Lectura válida
        API->>DB: INSERT odometer_readings + UPDATE vehicles.current_odometer_km
        API->>DOM: calculateAvgKmPerDay() + evaluatePlanStatus()
        API->>DB: UPDATE maintenance_plans (status, projected_due_date)
        API->>DOM: buildDedupKey() para DUE_SOON / OVERDUE
        API->>DB: INSERT notifications_log ON CONFLICT DO NOTHING
        API-->>UI: 201 Created (lectura + planes actualizados)
    end
```

---

## 4. Estructura Modular Propuesta del Código

```text
src/
├── api/
│   ├── config/          # Variables de entorno validadas con Zod
│   ├── db/              # Adaptador dual PGlite / pg + migraciones SQL + seed
│   ├── domain/          # Funciones puras RN-01..RN-10 (sin I/O)
│   ├── middleware/      # Auth JWT, CSRF, error handler, request logger
│   ├── repositories/    # Consultas SQL parametrizadas aisladas por user_id
│   ├── routes/          # Rutas Fastify /api/v1/* con esquemas Zod
│   ├── services/        # Casos de uso transaccionales, PDF/CSV, asistente
│   ├── migrate-cli.ts   # CLI npm run db:migrate
│   ├── seed-cli.ts      # CLI npm run db:seed
│   └── server.ts        # Punto de entrada API
├── mcp/
│   └── server.ts        # Servidor MCP (@modelcontextprotocol/sdk)
└── web/
    ├── index.html
    ├── main.tsx
    ├── public/          # manifest.webmanifest, sw.js, iconos
    ├── api/             # Cliente HTTP tipado con manejo CSRF
    ├── components/      # Semáforo, modal 1-clic, gráficas Recharts, asistente
    └── pages/           # Login, Dashboard, Vehículo, Reportes, Notificaciones
```

---

## 5. Patrón de Trabajo Multiagente (SDD)

La arquitectura refleja la separación del equipo multiagente:
- **`spec_architect`** define contratos (`specs/api.md`, `specs/data-model.md`, `specs/business-rules.md`) antes de codificar.
- **`backend_engineer`** implementa `src/api/**` y `src/mcp/**` garantizando que el dominio puro (`domain/`) sea testeable sin BD.
- **`frontend_engineer`** implementa `src/web/**` contra los contratos exactos de `/api/v1` y diseña la experiencia PWA.
- **`qa_devops_engineer`** automatiza pruebas unitarias (`domain/`), integración (`Fastify + PGlite`), componentes (`Testing Library`) y E2E (`Playwright`) junto con Docker y CI.
