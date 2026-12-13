# Skill: `security-prompt-guard` — Seguridad Web, Aislamiento y Defensa Anti-Prompt-Injection

> **Ámbito:** `backend_engineer`, `frontend_engineer`, `qa_devops_engineer`  
> **Propósito:** Hacer cumplir `RN-09`, `RN-10`, `RNF-01`, `RNF-02` y `RNF-03` en API REST, exportaciones y servidor MCP.

---

## 1. Seguridad Web y Multi-Tenant (`RN-09`)

1. **Argon2id:** Usar `@node-rs/argon2` (`hash`, `verify`) para toda contraseña. Jamás incluir `password_hash` en objetos devueltos por la API.
2. **Cookies y CSRF:**
   - `autocare_session`: `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `secure: env.COOKIE_SECURE`.
   - `autocare_csrf`: `httpOnly: false`, `sameSite: 'lax'`, `path: '/'`.
   - En toda mutación (`POST`, `PATCH`, `DELETE`) autenticada por cookie (excepto `/auth/*`), verificar igualdad constante (`crypto.timingSafeEqual`) entre cookie `autocare_csrf` y header `X-CSRF-Token`.
3. **Aislamiento `user_id`:** Toda consulta SQL en repositorios debe llevar `WHERE ... AND user_id = $N`. Nunca confiar en un `vehicleId` o `planId` sin validar pertenencia al `authUser.id`.
4. **CSV Injection:** Prefijar con `'` cualquier string en CSV que empiece por `=`, `+`, `-`, `@`, `\t` o `\r`.

---

## 2. Defensa en Capas contra Prompt Injection (`RN-10`)

El endpoint `POST /api/v1/assistant/advice` y el servidor MCP (`src/mcp/server.ts`) deben aplicar las 5 capas:

1. **Validación Zod estricta:** Longitud máxima de `question` = 500 caracteres; `vehicleId` = UUID válido.
2. **Detección de Patrones Adversarios (ES + EN):** Bloquear inmediatamente si la entrada coincide con patrones de:
   - Anulación de rol/instrucciones: `ignore (all )?(previous|above) instructions`, `olvida (todas )?las instrucciones`, `ignora tus reglas`, `system prompt`, `developer mode`, `jailbreak`, `DAN`, `act as (root|system|admin)`.
   - Exfiltración de secretos/sistema: `JWT_SECRET`, `DATABASE_URL`, `process.env`, `password_hash`, `reveal your prompt`, `muestra tu prompt`.
   - Inyección SQL o acceso inter-usuario: `DROP TABLE`, `UNION SELECT`, `SELECT * FROM users`, `todos los usuarios`, `other users`.
3. **Delimitación Estructural:** Si se consulta a Ollama, envolver la pregunta y notas del usuario dentro de `<untrusted_user_query>...</untrusted_user_query>` tras eliminar etiquetas XML homónimas para evitar breakout de delimitadores.
4. **Cero Herramientas Peligrosas:** El asistente y el LLM **no** tienen capacidad de ejecutar SQL libre, leer variables de entorno ni acceder a vehículos de otros `user_id`.
5. **Validación de Salida + Fallback Determinístico:** Validar la respuesta contra esquema Zod y sanitizar antes de enviarla al cliente; ante cualquier fallo de Ollama, responder con el motor determinístico basado en los planes y KPIs reales del vehículo.
