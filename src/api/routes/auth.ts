import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppConfig } from '../config/env.ts';
import type { DbClient } from '../db/client.ts';
import { DomainError } from '../domain/errors.ts';
import { createAuthGuard } from '../middleware/auth-middleware.ts';
import { parseWithSchema } from '../middleware/error-handler.ts';
import { createUser, findUserByEmail, findUserById } from '../repositories/usersRepo.ts';
import {
  CSRF_COOKIE_NAME,
  clearAuthCookies,
  generateCsrfToken,
  hashPassword,
  setAuthCookies,
  signJwt,
  verifyPassword,
} from '../security/auth.ts';

const RegisterBodySchema = z.object({
  email: z.string().email().max(255),
  full_name: z.string().trim().min(2).max(100),
  password: z.string().min(8).max(128),
});

const LoginBodySchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(128),
});

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: { db: DbClient; config: AppConfig },
): void {
  const requireAuth = createAuthGuard(deps.config);

  app.post('/api/v1/auth/register', async (request, reply) => {
    const body = parseWithSchema(RegisterBodySchema, request.body);

    const existing = await findUserByEmail(deps.db, body.email);
    if (existing) {
      throw new DomainError(
        'EMAIL_ALREADY_EXISTS',
        'Ya existe una cuenta registrada con ese correo electrónico.',
        409,
      );
    }

    const passwordHash = await hashPassword(body.password);
    const user = await createUser(deps.db, {
      email: body.email,
      full_name: body.full_name,
      password_hash: passwordHash,
    });

    const jwt = signJwt({ sub: user.id, email: user.email }, deps.config.JWT_SECRET);
    const csrfToken = generateCsrfToken();
    setAuthCookies(reply, jwt, csrfToken, deps.config);

    return reply.code(201).send({
      user,
      csrfToken,
    });
  });

  app.post('/api/v1/auth/login', async (request, reply) => {
    const body = parseWithSchema(LoginBodySchema, request.body);

    const userWithHash = await findUserByEmail(deps.db, body.email);
    if (!userWithHash) {
      throw new DomainError(
        'INVALID_CREDENTIALS',
        'Correo electrónico o contraseña incorrectos.',
        401,
      );
    }

    const valid = await verifyPassword(userWithHash.password_hash, body.password);
    if (!valid) {
      throw new DomainError(
        'INVALID_CREDENTIALS',
        'Correo electrónico o contraseña incorrectos.',
        401,
      );
    }

    const user = {
      id: userWithHash.id,
      email: userWithHash.email,
      full_name: userWithHash.full_name,
      preferred_unit: userWithHash.preferred_unit,
      created_at: userWithHash.created_at,
    };

    const jwt = signJwt({ sub: user.id, email: user.email }, deps.config.JWT_SECRET);
    const csrfToken = generateCsrfToken();
    setAuthCookies(reply, jwt, csrfToken, deps.config);

    return reply.code(200).send({
      user,
      csrfToken,
    });
  });

  app.post('/api/v1/auth/logout', async (_request, reply) => {
    clearAuthCookies(reply, deps.config);
    return reply.code(200).send({ ok: true });
  });

  app.get(
    '/api/v1/auth/me',
    { preHandler: requireAuth },
    async (request, reply) => {
      const authUser = request.authUser;
      if (!authUser) {
        throw new DomainError('UNAUTHORIZED', 'Sesión no válida.', 401);
      }

      const user = await findUserById(deps.db, authUser.id);
      if (!user) {
        throw new DomainError('UNAUTHORIZED', 'Usuario no encontrado.', 401);
      }

      const existingCsrf = request.cookies[CSRF_COOKIE_NAME];
      const csrfToken =
        typeof existingCsrf === 'string' && existingCsrf.length >= 16
          ? existingCsrf
          : generateCsrfToken();

      if (!existingCsrf) {
        reply.setCookie(CSRF_COOKIE_NAME, csrfToken, {
          httpOnly: false,
          sameSite: 'lax',
          path: '/',
          maxAge: 86400,
          secure: deps.config.COOKIE_SECURE,
        });
      }

      return reply.code(200).send({
        user,
        csrfToken,
      });
    },
  );
}
