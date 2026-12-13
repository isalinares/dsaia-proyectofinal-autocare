# Especificación ODD — Outcomes y Descubrimiento de Valor (`specs/outcomes.md`)

> **Proyecto:** AutoCare Preventivo  
> **Metodología:** Outcome-Driven Development (ODD)  
> **Directora del Proyecto:** Isabella Linares (U.T.P. - F.I.S.C. @ 1GS-241 II 2026)

---

## 1. Definición del Problema

Los propietarios de vehículos particulares suelen gestionar el mantenimiento de forma **reactiva**: acuden al taller cuando escuchan un ruido, aparece una falla mecánica o reciben una multa por seguro o placa vencida. Las hojas de cálculo, notas en el teléfono o calcomanías en el parabrisas fallan porque:
1. No proyectan automáticamente cuándo se cumplirá el próximo servicio según el uso real (kilómetros/día).
2. No unifican en un solo lugar reglas por kilometraje (aceite, llantas, frenos) y reglas por fecha fija (seguro, placa).
3. Exigen fricción alta de registro, provocando abandono a las pocas semanas.
4. No traducen los registros en visibilidad financiera (costo por kilómetro, gasto por categoría, salud de la flota).

---

## 2. Resultado Objetivo de Fase 2 (North Star Outcome)

> **"Transformar el cuidado del vehículo de reactivo a preventivo y basado en datos, logrando que el propietario sepa en todo momento qué servicio o trámite se aproxima, reciba recordatorios a tiempo y tome mejores decisiones mediante dashboards visuales de salud y costos, con el mínimo esfuerzo de registro."**

---

## 3. Personas / Arquetipos de Usuario

### P1 — Carlos Mendoza (Propietario Urbano Diario)
- **Perfil:** Profesional de 31 años, conduce ~40 km diarios en ciudad hacia trabajo y universidad. Tiene 1 sedán compacto (Toyota Corolla 2019).
- **Dolor:** Olvida cuándo fue el último cambio de aceite y descubre vencimientos de placa a última hora.
- **Necesidad:** Registrar el odómetro en menos de 15 segundos desde el celular y ver un semáforo claro (verde/amarillo/rojo) con la fecha estimada del próximo servicio.

### P2 — Elena Vargas (Administradora de Hogar con Múltiples Vehículos)
- **Perfil:** 42 años, administra 2 vehículos familiares (SUV familiar + hatch urbano).
- **Dolor:** No sabe cuánto gasta mensualmente en mantenimiento ni qué vehículo consume más por kilómetro; pierde recibos de taller.
- **Necesidad:** Centralizar comprobantes, consultar dashboards comparativos de gastos, exportar informes PDF/CSV y recibir alertas anticipadas sin duplicados.

### P3 — Luis Ortega (Conductor Intensivo / Reparto Independiente)
- **Perfil:** 28 años, recorre 90–120 km diarios. Su vehículo es su herramienta de ingreso.
- **Dolor:** Los intervalos fijos por meses no aplican a su kilometraje acelerado; un freno desgastado significa días sin trabajar.
- **Necesidad:** Proyección dinámica basada en su `avg_km_per_day` real, exportación al calendario `.ics` y consulta rápida mediante asistente preventivo.

---

## 4. Preguntas de Descubrimiento ODD

| ID | Pregunta de Descubrimiento | Evidencia / Decisión Derivada |
| :--- | :--- | :--- |
| **DQ-01** | ¿Cuánto tiempo máximo tolera un usuario para actualizar su kilometraje? | <= 15 segundos en flujo de 1 clic desde el dashboard (`RF-03`, `RN-01`). |
| **DQ-02** | ¿Cómo anticipar fechas cuando los intervalos son por kilómetros y el usuario maneja más o menos cada mes? | Cálculo dinámico de `avg_km_per_day` con ventana histórica y fallback de 35 km/día (`RN-04`). |
| **DQ-03** | ¿Qué convierte una lista de fechas en acción oportuna sin fatiga de alertas? | Semáforo de 3 niveles (`OK`, `DUE_SOON`, `OVERDUE`) + deduplicación por `dedup_key` (`RN-05`, `RN-06`). |
| **DQ-04** | ¿Cómo respaldar decisiones de venta, presupuesto o garantía? | Dashboard visual (salud %, costo/km, gasto mensual y por categoría, cumplimiento) + exportes PDF/CSV (`RF-08`, `RN-08`). |
| **DQ-05** | ¿Cómo aprovechar IA sin exponer datos de otros usuarios ni vulnerar reglas por Prompt Injection? | Servidor MCP acotado por `user_id` + defensa en capas anti-prompt-injection (`RF-10`, `RN-10`). |

---

## 5. Outcomes Medibles (O1 – O4)

| ID | Outcome Medible | Métrica de Éxito / Meta | Trazabilidad a Requisitos |
| :--- | :--- | :--- | :--- |
| **O1** | **Adopción sin fricción del registro de odómetro** | Registrar una nueva lectura de kilometraje desde el panel principal en **<= 3 interacciones / < 15 segundos**, con validación instantánea de retrocesos (`is_correction`). | `RF-02`, `RF-03`, `RN-01` |
| **O2** | **Anticipación preventiva confiable** | **100%** de los planes activos muestran estado (`OK` / `DUE_SOON` / `OVERDUE`), `next_due_km` y `projected_due_date` actualizados inmediatamente tras cada lectura o servicio completado, sin alertas duplicadas por ciclo. | `RF-04`, `RF-05`, `RF-06`, `RN-02`–`RN-07` |
| **O3** | **Visibilidad financiera y de salud vehicular** | El propietario visualiza en **1 sola vista** su índice de salud (%), costo total, costo por kilómetro (`$/km`), tasa de cumplimiento (%) y desglose mensual/categoría, pudiendo exportar **PDF y CSV en < 3 s**. | `RF-07`, `RF-08`, `RN-08` |
| **O4** | **Ecosistema asistido seguro y portable** | Descarga de eventos `.ics` para cualquier plan, operación offline/PWA instalable, y consultas al asistente preventivo / MCP con **0% de fuga inter-usuario** y bloqueo efectivo de ataques de Prompt Injection. | `RF-05`, `RF-09`, `RF-10`, `RN-09`, `RN-10`, `RNF-01`–`RNF-07` |

---

## 6. Recorrido de Valor (Value Stream)

```mermaid
flowchart LR
    A["1. Registro Seguro\n(Argon2id + JWT)"] --> B["2. Alta de Vehículo\n+ Planes Base"]
    B --> C["3. Lectura Rápida\nde Odómetro (1 clic)"]
    C --> D["4. Motor Preventivo\n(avg_km/día + Semáforo)"]
    D --> E["5. Recordatorio Sin Duplicados\n+ Calendario .ics"]
    E --> F["6. Servicio Completado\n(Recálculo + Comprobante)"]
    F --> G["7. Dashboard Salud/Costos\n+ Reportes PDF/CSV + Asistente IA"]
```
