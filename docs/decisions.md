# Registro de Decisiones de Arquitectura y Diseño (`docs/decisions.md`)

> **Proyecto:** AutoCare Preventivo  
> **Formato:** ADR ligero (Decisión, Contexto, Alternativas, Consecuencias)

---

| ID | Decisión | Contexto y Justificación | Alternativas Descartadas |
| :--- | :--- | :--- | :--- |
| **D01** | **Adaptador dual PostgreSQL (`pg`) + PGlite embebido (`@electric-sql/pglite`)** | Garantizar que el proyecto corra en un solo comando (`npm run demo` o en CI/E2E) sin exigir Docker ni instalación local de Postgres, pero usando **SQL PostgreSQL real** compatible al 100% con `docker-compose.yml` (`postgres:17-alpine`). | SQLite / Prisma con SQLite (introduciría diferencias de dialecto con PostgreSQL y tipos como `UUID`/`TIMESTAMPTZ`). |
| **D02** | **Hashing de contraseñas con Argon2id (`@node-rs/argon2`)** | Estándar recomendado por OWASP resistente a ataques por GPU/ASIC; además mantiene fidelidad exacta con la arquitectura propuesta en Fase 2. | `bcrypt` o `SHA-256` simple (menos resistente a fuerza bruta moderna). |
| **D03** | **Sesión JWT en Cookie `HttpOnly` + Protección CSRF (`X-CSRF-Token`)** | Evita exposición del token JWT ante ataques XSS (a diferencia de `localStorage`) mientras mitiga CSRF mediante validación double-submit en mutaciones. | Guardar JWT en `localStorage` (vulnerable a lectura por scripts XSS). |
| **D04** | **Validación de contratos con Zod v4 en API REST y herramientas MCP** | Unifica validación de tipos en tiempo de ejecución con inferencia TypeScript estricta, asegurando cumplimiento de `specs/api.md` y previniendo payloads malformados. | Validación manual con `if/typeof` dispersa en controladores. |
| **D05** | **Motor preventivo puro en `src/api/domain/` sin dependencias de I/O** | Aislar `RN-01..RN-08` como funciones puras permite pruebas unitarias determinísticas en milisegundos y reutilización idéntica desde API REST y servidor MCP. | Mezclar cálculos de fechas/semáforo dentro de queries SQL o handlers Fastify. |
| **D06** | **Deduplicación idempotente de alertas en BD mediante `dedup_key UNIQUE`** | Garantiza cero alertas repetidas por ciclo/severidad (`RN-06`) incluso ante ejecuciones concurrentes o reintentos del evaluador, sin depender obligatoriamente de Redis. | Control solo en memoria (se perdería al reiniciar el proceso). |
| **D07** | **Planificador en memoria + endpoint `/reminders/evaluate` (con Redis opcional)** | Permite probar y demostrar recordatorios preventivos inmediatamente en evaluación académica sin infraestructura externa, manteniendo compatibilidad con Redis/BullMQ. | Exigir worker Redis separado para arrancar la app. |
| **D08** | **Generación de reportes PDF con `pdfkit` y CSV RFC 4180 con neutralización anti-fórmula** | `pdfkit` genera PDFs nativos en Node sin requerir Chromium/Puppeteer en runtime, reduciendo latencia y memoria, mientras el CSV neutraliza prefijos `= + - @`. | Renderizar HTML a PDF con Puppeteer en runtime (pesado y lento). |
| **D09** | **Gráficas del dashboard con `recharts` + PWA nativa (`manifest.webmanifest` + `sw.js`)** | `recharts` ofrece componentes declarativos nativos para React 19; los archivos PWA estándar evitan complejidad innecesaria en Vite 6 y cumplen `RF-09`. | Librerías de gráficos imperativas sin integración React o wrappers pesados. |
| **D10** | **Servidor MCP (`@modelcontextprotocol/sdk`) + Defensa Multicapa Anti-Prompt-Injection (`RN-10`)** | Expone capacidades seguras a asistentes IA externos mediante herramientas acotadas por `user_id` y validación Zod, bloqueando inyecciones y usando fallback determinístico si Ollama no está disponible. | Conectar un LLM directamente a SQL o permitir prompts sin delimitación ni filtro. |
