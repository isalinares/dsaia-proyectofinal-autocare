# Skill: `sdd-compliance` — Verificación de Cumplimiento ODD/SDD

> **Ámbito:** Todos los agentes (`spec_architect`, `backend_engineer`, `frontend_engineer`, `qa_devops_engineer`)  
> **Propósito:** Asegurar que el código, los contratos HTTP, el esquema SQL y las pruebas permanezcan 100% sincronizados con `specs/`.

---

## 1. Flujo Obligatorio Spec-First

1. **Leer antes de escribir:** Consultar `specs/api.md`, `specs/data-model.md` y `specs/business-rules.md` antes de crear o modificar cualquier módulo.
2. **Prohibido inventar contratos silenciosamente:** No cambiar nombres de rutas, códigos HTTP, nombres de campos JSON ni columnas SQL sin que `spec_architect` actualice primero la especificación correspondiente.
3. **Propiedad estricta de archivos:** Respetar la matriz de propiedad definida en `AGENTS.md`.

---

## 2. Checklist de Trazabilidad SDD

Antes de dar por completado un issue o abrir PR hacia `develop`, verificar:

| Verificación | Fuente de Verdad | Qué Validar |
| :--- | :--- | :--- |
| **Tablas y Columnas SQL** | `specs/data-model.md` | Nombres exactos (`users`, `vehicles`, `odometer_readings`, `maintenance_plans`, `services_and_expenses`, `notifications_log`), restricciones `CHECK` y `UNIQUE (dedup_key)`. |
| **Rutas y Payloads REST** | `specs/api.md` | Prefijo `/api/v1`, códigos `200`/`201`/`400`/`401`/`403`/`404`/`409`/`422`, formato `{ error: { code, message, details } }`. |
| **Reglas de Negocio** | `specs/business-rules.md` | `RN-01` a `RN-10` implementadas sin atajos ni constantes alteradas. |
| **Criterios de Aceptación** | `specs/acceptance-criteria.md` | Cada `AC-01..AC-14` cubierto por al menos una prueba automatizada real. |
| **Commits Identificables** | `AGENTS.md` | Prefijo `[Agent: <nombre>]` + Conventional Commits. |

---

## 3. Regla de Verificación Real (Cero Alucinaciones)

- Nunca declarar que una prueba o build pasa sin haber ejecutado el comando real (`npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build:web`) **después de la última edición**.
- Reportar únicamente rutas de archivos, símbolos y resultados observados directamente.
