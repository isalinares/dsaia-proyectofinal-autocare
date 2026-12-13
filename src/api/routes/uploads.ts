import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppConfig } from '../config/env.ts';
import { DomainError } from '../domain/errors.ts';
import { createAuthGuard } from '../middleware/auth-middleware.ts';
import { parseWithSchema } from '../middleware/error-handler.ts';
import { readLocalReceiptFile } from '../services/storage.ts';

const UploadParamsSchema = z.object({
  userId: z.string().uuid(),
  filename: z.string().min(1).max(200),
});

export function registerUploadRoutes(
  app: FastifyInstance,
  deps: { config: AppConfig },
): void {
  const requireAuth = createAuthGuard(deps.config);

  app.get(
    '/api/v1/uploads/:userId/:filename',
    { preHandler: requireAuth },
    async (request, reply) => {
      const params = parseWithSchema(UploadParamsSchema, request.params);
      if (params.userId !== request.authUser!.id) {
        throw new DomainError('NOT_FOUND', 'Comprobante no encontrado.', 404);
      }

      const file = await readLocalReceiptFile(
        deps.config,
        params.userId,
        params.filename,
      );
      if (!file) {
        throw new DomainError('NOT_FOUND', 'Comprobante no encontrado.', 404);
      }

      const lower = file.filename.toLowerCase();
      const contentType = lower.endsWith('.pdf')
        ? 'application/pdf'
        : lower.endsWith('.png')
          ? 'image/png'
          : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
            ? 'image/jpeg'
            : 'application/octet-stream';

      return reply
        .code(200)
        .header('Content-Type', contentType)
        .header('Content-Disposition', `inline; filename="${file.filename}"`)
        .send(file.buffer);
    },
  );
}
