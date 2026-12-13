import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppConfig } from '../config/env.ts';
import type { DbClient } from '../db/client.ts';
import { DomainError } from '../domain/errors.ts';
import { createAuthGuard } from '../middleware/auth-middleware.ts';
import { parseWithSchema } from '../middleware/error-handler.ts';
import {
  countUnreadNotifications,
  listNotificationsByUser,
  markNotificationRead,
} from '../repositories/notificationsRepo.ts';
import { evaluateRemindersForUser } from '../services/reminders.ts';

const EvaluateBodySchema = z
  .object({
    vehicleId: z.string().uuid().optional(),
    channel: z.enum(['in_app', 'email', 'push', 'whatsapp']).optional(),
  })
  .optional()
  .default({});

const NotificationsQuerySchema = z.object({
  vehicleId: z.string().uuid().optional(),
  unreadOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

const NotificationIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export function registerReminderRoutes(
  app: FastifyInstance,
  deps: { db: DbClient; config: AppConfig },
): void {
  const requireAuth = createAuthGuard(deps.config);

  app.post(
    '/api/v1/reminders/evaluate',
    { preHandler: requireAuth },
    async (request, reply) => {
      const body = parseWithSchema(EvaluateBodySchema, request.body ?? {});
      const result = await evaluateRemindersForUser(
        deps.db,
        deps.config,
        request.authUser!.id,
        body,
      );
      return reply.code(200).send(result);
    },
  );

  app.get(
    '/api/v1/notifications',
    { preHandler: requireAuth },
    async (request, reply) => {
      const query = parseWithSchema(NotificationsQuerySchema, request.query ?? {});
      const [notifications, unreadCount] = await Promise.all([
        listNotificationsByUser(deps.db, request.authUser!.id, {
          vehicleId: query.vehicleId,
          unreadOnly: query.unreadOnly,
        }),
        countUnreadNotifications(deps.db, request.authUser!.id, query.vehicleId),
      ]);

      return reply.code(200).send({
        notifications,
        unread_count: unreadCount,
      });
    },
  );

  app.patch(
    '/api/v1/notifications/:id/read',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(NotificationIdParamsSchema, request.params);
      const updated = await markNotificationRead(
        deps.db,
        params.id,
        request.authUser!.id,
      );
      if (!updated) {
        throw new DomainError('NOT_FOUND', 'Notificación no encontrada.', 404);
      }
      return reply.code(200).send({ notification: updated });
    },
  );
}
