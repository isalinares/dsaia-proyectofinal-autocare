# Guía de Presentación (Máx. 5 Láminas · 4 Minutos + DEMO)

> **Proyecto:** AutoCare Preventivo  
> **Fecha y Lugar:** Miércoles 16 de diciembre, 6:30 PM – 8:30 PM · Salón 3-320  
> **Entrega en MS Teams:** Máximo 16 de diciembre a las 5:30 PM  
> **Peso en Calificación:** 60% Presentación + Respuestas a Dudas | 40% Repo/Issues/Commits/Specs/App/Temas

---

## Estructura Sugerida de las 5 Láminas (Tiempo objetivo: ~2 min 15 s)

### Lámina 1 — Problema, Resultado (ODD Fase 2) y Solución
- **Título:** AutoCare Preventivo: De mantenimiento reactivo a preventivo basado en datos.
- **Resultado buscado (Fase 2):** Que el propietario sepa en todo momento qué servicio o trámite se aproxima, reciba recordatorios a tiempo y tome mejores decisiones mediante dashboards visuales de salud y costos, con el mínimo esfuerzo de registro.
- **Solución:** PWA responsiva donde el usuario actualiza su odómetro en 1 clic y el motor recalcula fechas proyectadas (`avg_km_per_day`), semáforo (`OK` / `DUE_SOON` / `OVERDUE`), recordatorios deduplicados, calendario `.ics` y reportes PDF/CSV.

### Lámina 2 — Arquitectura: Original (Fase 2) vs Final Implementada
- **Incluir imagen original (`image.png`)** junto al diagrama de adaptación final (`docs/architecture-comparison.md`):
  - **Se mantuvo íntegro:** React 19 + TS + Vite + Tailwind + Recharts, Fastify + Zod, Argon2id + HttpOnly JWT + CSRF, PDFKit/CSV, esquemas SQL normalizados, Vitest + Playwright + GitHub Actions CI.
  - **Evolución en Arquitectura Final:** Adaptador dual **PGlite embebido / PostgreSQL 17** (demo sin Docker + producción en Docker), almacenamiento local/`S3`, recordatorios deduplicados + `.ics`, **Servidor MCP (`src/mcp/server.ts`)** y **Defensa en 5 capas anti-Prompt-Injection**.

### Lámina 3 — 4 Entregables Clave del Ciclo (`Entregar`)
*(La guía pide presentar 4 elementos de la sección "Entregar"; estos son los más contundentes):*
1. **Specs ODD / SDD + Skills (`specs/`, `.agents/skills/`):** Cadena trazable `O1–O4 -> RF -> RN-01..10 -> AC-01..14 -> Pruebas` (`docs/traceability.md`).
2. **Modelo de Datos Relacional (`specs/data-model.md`, `db/migrations/001_init.sql`):** 6 tablas normalizadas con integridad referencial, `CHECK` constraints, aislamiento por `user_id` y `dedup_key UNIQUE`.
3. **Pruebas Automatizadas & CI/CD (`tests/`, `.github/workflows/ci.yml`):** `typecheck` estricto + `28` unitarias + `10` integración API/BD real + `4` web + `1` flujo E2E completo en Chromium Playwright.
4. **Git Flow Multiagente (`branches`, `issues`, `PRs`, `commits`):** Ramas por rol (`docs/sdd-specs`, `feat/backend-core-mcp`, `feat/frontend-pwa-dashboards`, `test/qa-ci-e2e`) con commits identificables `[Agent: ...]` y aprobación humana hacia `develop` y `main`.

### Lámina 4 — AI Development Log y Conceptos del Semestre Aplicados
- **Dirección Humana (Isabella):** Definió ODD, arquitectura, ADRs y revisó/aprobó cada rama hacia `develop`.
- **4 Agentes con Roles:** `spec_architect` (ODD/SDD/Skills), `backend_engineer` (Fastify/PGlite/PDF/MCP), `frontend_engineer` (React PWA/Recharts) y `qa_devops_engineer` (Vitest/Playwright/CI).
- **Bugs reales detectados por QA/E2E:** Proxy `/api/` en Vite capturando `/api/client.ts` (corregido a `/api/v1/`), enlace IPv6 `::1` vs `127.0.0.1` en Playwright y race condition de `useEffect` en `OdometerQuickCard.tsx`.
- **Temas del semestre integrados:** ODD/SDD (Lab 13), Multiagentes + Skills, Modelado SQL, Argon2id/JWT/CSRF (Lab Contraseñas), Prompt Injection Defense (Lab 11), MCP + Ollama opcional (Lab 16) y CI/CD.

### Lámina 5 — Guion Rápido para DEMO en Vivo (~1 min 30 s)
1. Abrir terminal en `dsaia-proyectofinal-autocare` y ejecutar **`npm run demo`**.
2. Clic en **"Entrar con cuenta Demo (Isabella)"** (`isabella@autocare.local`).
3. Mostrar el **Semáforo Preventivo** (`OVERDUE` rojo, `DUE_SOON` amarillo, `OK` verde) y el promedio `km/día`.
4. Cambiar el odómetro (`+500`) -> clic en **"Actualizar Odómetro"** -> mostrar recálculo inmediato.
5. Clic en **"Marcar realizado"** en un plan o **"Evaluar Recordatorios"** -> mostrar actualización de KPIs y gráficas **Recharts**.
6. Mostrar descarga de **PDF** (`PDFKit`) o **CSV** y calendario **`.ics`**.
7. En el **Asistente Preventivo**, hacer clic en **"Probar defensa Prompt Injection"** -> mostrar bloqueo en vivo (`PROMPT_INJECTION_DETECTED`).

---

## Posibles Preguntas del Profesor / Compañeros y Respuestas Clave

1. **¿Cómo trabajan los multiagentes y cuál fue tu rol?**
   > Yo actué como Directora del Proyecto (Product/Tech Lead): definí el problema (ODD Fase 2), la arquitectura inicial, validé los contratos (`specs/api.md`, `data-model.md`) y aprobé cada rama. Delegué en 4 agentes con propiedad exclusiva de archivos (`spec_architect`, `backend_engineer`, `frontend_engineer`, `qa_devops_engineer`) para trabajar en paralelo sin colisiones.
2. **¿Por qué usaron PGlite además de PostgreSQL?**
   > La arquitectura soporta `PostgreSQL 17` vía `pg` y `docker-compose.yml`, pero como la laptop de demo no requiere Docker levantado, implementamos un adaptador `DbClient` dual donde `PGlite` ejecuta el **mismo SQL PostgreSQL** embebido en Node 24. Así garantizamos portabilidad en CI, producción y demo en vivo.
3. **¿Cómo calculan cuándo toca el próximo mantenimiento si el dueño no ingresa datos todos los días?**
   > Calculamos `avg_km_per_day` usando la diferencia entre la lectura más reciente y lecturas previas del odómetro (acotado entre `5` y `500` km/día, con fallback de `35 km/día` si hay menos de 2 lecturas). Con eso proyectamos la fecha estimada y activamos `DUE_SOON` al faltar `<= 500 km` o `<= 15 días`.
4. **¿Cómo evitan que lleguen alertas repetidas o spam?**
   > Cada alerta genera un `dedup_key` determinístico (`planId:status:ciclo`) protegido por una restricción `UNIQUE` en `notifications_log` e insertado con `ON CONFLICT DO NOTHING`.
5. **¿Cómo implementaron MCP y para qué sirve aquí?**
   > Usamos `@modelcontextprotocol/sdk` en `src/mcp/server.ts` exponiendo herramientas estructuradas (`get_vehicle_preventive_status`, `project_next_maintenance`, `log_odometer_reading`, `evaluate_due_alerts`) acotadas por `userId`, permitiendo que cualquier cliente o agente compatible consulte o registre lecturas de forma segura y validada con Zod.
6. **¿Cómo protegen el asistente IA contra Prompt Injection?**
   > Aplicamos defensa en 5 capas: detector bilingüe (`prompt-guard.ts`), encapsulamiento `<untrusted_user_query>`, aislamiento de privilegios (no accede a secretos ni SQL libre), validación Zod del JSON de salida y respaldo determinístico.
