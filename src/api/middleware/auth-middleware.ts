import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AppConfig } from '../config/env.ts';
import {
  CSRF_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  constantTimeMatch,
  verifyJwt,
} from '../security/auth.ts';

export type AuthUser = {
  id: string;
  email: string;
};

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUser;
    authSource?: 'cookie' | 'bearer';
  }
}

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

export function createAuthGuard(config: Pick<AppConfig, 'JWT_SECRET'>) {
  return async function requireAuth(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    const authHeader = request.headers.authorization;
    let token: string | undefined;
    let source: 'cookie' | 'bearer' = 'cookie';

    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
      source = 'bearer';
    } else if (typeof request.cookies[SESSION_COOKIE_NAME] === 'string') {
      token = request.cookies[SESSION_COOKIE_NAME];
      source = 'cookie';
    }

    if (!token) {
      await reply.code(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Sesión no iniciada o token ausente.',
          details: {},
        },
      });
      return;
    }

    const payload = verifyJwt(token, config.JWT_SECRET);
    if (!payload) {
      await reply.code(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Sesión inválida o expirada.',
          details: {},
        },
      });
      return;
    }

    if (source === 'cookie' && MUTATING_METHODS.has(request.method.toUpperCase())) {
      const csrfCookie = request.cookies[CSRF_COOKIE_NAME];
      const csrfHeaderRaw = request.headers['x-csrf-token'];
      const csrfHeader = Array.isArray(csrfHeaderRaw) ? csrfHeaderRaw[0] : csrfHeaderRaw;

      if (!constantTimeMatch(csrfCookie, csrfHeader)) {
        await reply.code(403).send({
          error: {
            code: 'CSRF_INVALID',
            message: 'Token CSRF inválido o ausente en encabezado X-CSRF-Token.',
            details: {},
          },
        });
        return;
      }
    }

    request.authUser = {
      id: payload.sub,
      email: payload.email,
    };
    request.authSource = source;
  };
}
