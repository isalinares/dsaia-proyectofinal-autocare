# Comparación Arquitectónica: Arquitectura Original (Fase 2) vs. Arquitectura Final Implementada (`docs/architecture-comparison.md`)

> **Proyecto:** AutoCare Preventivo  
> **Propósito:** Documentación técnica y visual para sustentación académica (U.T.P. - F.I.S.C. 1GS-241 II 2026) que explica la evolución pragmática entre el diseño conceptual de Fase 2 y la arquitectura final ejecutable.

---

## 1. Resumen Ejecutivo de la Evolución

La **Arquitectura Final Implementada** conserva al **100%** el núcleo funcional, las 5 áreas de datos y la separación en 4 capas de la **Arquitectura Original de Fase 2** (React + TypeScript + Vite + Tailwind, Fastify + Zod, PostgreSQL, autenticación Argon2id/JWT).

Sobre esa base, introduce **adaptadores duales de cero fricción** (para que el sistema funcione tanto sin Docker usando **PGlite** embebido como con **PostgreSQL 17 + Redis** vía `docker-compose.yml`), además de incorporar **exportación `.ics`**, un **servidor MCP** (`@modelcontextprotocol/sdk`) y **defensa en capas contra Prompt Injection**.

---

## 2. Diagrama de la Arquitectura Original (Propuesta en Fase 2)

```mermaid
flowchart TB
    subgraph ORIG_C1["Capa 1: Cliente Web / PWA"]
        O_WEB["React + TypeScript + Vite + Tailwind CSS\nDashboards + Formularios"]
    end

    subgraph ORIG_C2["Capa 2: API & Validación"]
        O_API["Fastify + Zod\nAuth Argon2id + JWT"]
    end

    subgraph ORIG_C3["Capa 3: Servicios y Tareas"]
        O_ENG["Motor Preventivo\n(Odómetro, Reglas, KPIs)"]
        O_RPT["Reportes PDF / CSV"]
        O_WORK["Cola de Trabajos\nBullMQ / Cron"]
    end

    subgraph ORIG_C4["Capa 4: Infraestructura Externa Obligatoria"]
        O_PG["PostgreSQL\n(5 áreas relacionales)"]
        O_RED["Redis\n(Colas / Caché)"]
        O_S3["Amazon S3\n(Comprobantes)"]
        O_MSG["Resend / WhatsApp / FCM\n(Notificaciones)"]
        O_SEN["Sentry\n(Observabilidad Externa)"]
    end

    O_WEB --> O_API
    O_API --> O_ENG
    O_API --> O_RPT
    O_ENG --> O_WORK
    O_ENG --> O_PG
    O_RPT --> O_PG
    O_API --> O_S3
    O_WORK --> O_RED
    O_WORK --> O_MSG
    O_API --> O_SEN
```

---

## 3. Diagrama de la Arquitectura Final Implementada

```mermaid
flowchart TB
    subgraph FIN_C1["Capa 1: PWA & Clientes MCP"]
        F_WEB["React 19 + TS + Vite 6 + Tailwind v4\nRecharts + PWA (manifest + sw.js)"]
        F_MCP_C["Clientes MCP\n(IDEs / Agentes)"]
    end

    subgraph FIN_C2["Capa 2: Gateway API & Protocolo MCP"]
        F_API["Fastify 5 + Zod 4\nArgon2id + Cookie HttpOnly JWT + CSRF"]
        F_MCP_S["Servidor MCP (@modelcontextprotocol/sdk)\nHerramientas acotadas por user_id"]
    end

    subgraph FIN_C3["Capa 3: Dominio Puro, Reportes & IA Segura"]
        F_ENG["Dominio Preventivo Puro\nRN-01..RN-08 + Calendario .ics"]
        F_RPT["PDFKit + CSV Anti-Injection"]
        F_AI["Asistente Preventivo\nGuardia Anti-Prompt-Injection + Ollama Opcional"]
    end

    subgraph FIN_C4["Capa 4: Adaptadores Duales (Cero-Fricción <-> Producción)"]
        F_DB["Adaptador BD Dual\nPGlite Embebido (default) | PostgreSQL 17 (Docker)"]
        F_Q["Planificador Dual\nMemoria + /reminders/evaluate | Redis Opcional"]
        F_ST["Almacenamiento Dual\nLocal ./uploads | S3 Opcional"]
        F_NT["Notificaciones Duales\nSimulado en BD | SMTP / Push"]
        F_OBS["Observabilidad Integrada\nLogs JSON + /api/v1/health"]
    end

    F_WEB --> F_API
    F_MCP_C --> F_MCP_S
    F_API --> F_ENG
    F_API --> F_RPT
    F_API --> F_AI
    F_MCP_S --> F_ENG
    F_MCP_S --> F_AI
    F_ENG --> F_DB
    F_RPT --> F_DB
    F_API --> F_ST
    F_ENG --> F_Q
    F_Q --> F_NT
    F_NT --> F_DB
    F_API --> F_OBS
```

---

## 4. Tabla Comparativa Detallada

| Dimensión / Componente | Arquitectura Original (Fase 2) | Arquitectura Final Implementada | Justificación Técnica del Cambio / Mejora |
| :--- | :--- | :--- | :--- |
| **Frontend Web** | React + TypeScript + Vite + Tailwind CSS | **React 19 + TypeScript + Vite 6 + Tailwind v4 + Recharts + PWA (`manifest.webmanifest`, `sw.js`)** | Se concretaron librerías de gráficas (`recharts`), íconos (`lucide-react`) y soporte PWA real instalable (`RF-09`). |
| **Backend & Validación** | Fastify + Zod + Argon2id + JWT | **Fastify 5 + Zod 4 + `@node-rs/argon2` + Cookie `HttpOnly` JWT + CSRF (`X-CSRF-Token`)** | Se reforzó la seguridad de navegador contra XSS/CSRF manteniendo el mismo stack base (`RN-09`). |
| **Base de Datos** | PostgreSQL único (requiere servidor/Docker) | **Adaptador Dual: `@electric-sql/pglite` embebido + `pg` PostgreSQL 17** (`DB_DRIVER`) | Permite ejecutar `npm run demo` y pruebas de integración/E2E sin depender de servicios externos ni Docker, usando el mismo SQL PostgreSQL (`D01`). |
| **Colas y Recordatorios** | Redis + cola asíncrona externa | **Planificador local en memoria + `POST /api/v1/reminders/evaluate` + Redis opcional (`docker-compose.yml`)** | Elimina dependencia obligatoria de Redis en desarrollo/evaluación, conservando deduplicación idempotente en PostgreSQL (`RN-06`). |
| **Almacenamiento de Comprobantes** | Amazon S3 | **Adaptador Dual: Almacenamiento local (`./uploads`) + interfaz S3 opcional** (`STORAGE_DRIVER`) | Evita costos/credenciales AWS en demo local sin sacrificar el patrón de adaptador de almacenamiento. |
| **Canales de Notificación** | Resend (Email) + WhatsApp + FCM | **Modo `simulated` persistido en `notifications_log` + SMTP configurable + exportación `.ics`** | Garantiza trazabilidad verificable en BD y pruebas automatizadas sin API keys pagas, añadiendo integración nativa con calendarios (`.ics`). |
| **Observabilidad** | Sentry (SaaS externo) | **Logging estructurado JSON nativo (`requestId`, `durationMs`) + `GET /api/v1/health`** | Telemetría autocontenida, sin envío de datos a terceros y verificable en CI. |
| **Capacidades IA e Interoperabilidad** | No detallado en el diagrama base | **Servidor MCP (`@modelcontextprotocol/sdk`) + Asistente Preventivo con Defensa Anti-Prompt-Injection (`RN-10`) + Ollama opcional** | Habilita integración segura con agentes de IA manteniendo aislamiento por `user_id` y bloqueo de ataques de inyección. |
| **Calidad & Verificación** | Pruebas conceptuales | **Suite completa Vitest (`unit`, `integration`, `web`) + Playwright (`e2e`)** | Cobertura verificable para cada criterio `AC-01` a `AC-14`. |

---

## 5. Puntos Clave para la Presentación

1. **No se descartó la arquitectura de Fase 2:** cada caja del diagrama original está implementada o representada mediante interfaz desacoplada.
2. **El SQL es 100% PostgreSQL real:** PGlite ejecuta el motor PostgreSQL compilado a WebAssembly, por lo que no hay discrepancias de dialecto como ocurriría con SQLite.
3. **Seguridad de nivel producción:** Argon2id, cookies `HttpOnly`, CSRF, Zod v4, neutralización CSV y defensa multicapa contra Prompt Injection en el asistente y MCP.
