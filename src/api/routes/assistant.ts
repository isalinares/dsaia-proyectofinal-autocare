import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppConfig } from '../config/env.ts';
import type { DbClient } from '../db/client.ts';
import { createAuthGuard } from '../middleware/auth-middleware.ts';
import { parseWithSchema } from '../middleware/error-handler.ts';
import { getPreventiveAdvice } from '../services/assistant.ts';

const AssistantBodySchema = z.object({
  vehicleId: z.string().uuid(),
  question: z.string().trim().min(2).max(500),
});

export function registerAssistantRoutes(
  app: FastifyInstance,
  deps: { db: DbClient; config: AppConfig },
): void {
  const requireAuth = createAuthGuard(deps.config);

  app.post(
    '/api/v1/assistant/advice',
    { preHandler: requireAuth },
    async (request, reply) => {
      const body = parseWithSchema(AssistantBodySchema, request.body);
      const result = await getPreventiveAdvice(
        deps.db,
        deps.config,
        request.authUser!.id,
        body,
      );
      return reply.code(200).send(result);
    },
  );
}
