import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { loadConfig, type AppConfig } from '../api/config/env.ts';
import { createDbClient, type DbClient } from '../api/db/client.ts';
import { runMigrations } from '../api/db/migrate.ts';
import { DomainError } from '../api/domain/errors.ts';
import { inspectPromptSafety, sanitizeAssistantOutput } from '../api/domain/prompt-guard.ts';
import { evaluateRemindersForUser } from '../api/services/reminders.ts';
import { getDashboardReport } from '../api/services/reports.ts';
import {
  getVehicleDetail,
  recordOdometerReading,
} from '../api/services/vehicles.ts';

function formatToolSuccess(data: unknown) {
  const json = sanitizeAssistantOutput(JSON.stringify(data, null, 2));
  return {
    content: [{ type: 'text' as const, text: json }],
  };
}

function formatToolError(err: unknown) {
  if (err instanceof DomainError) {
    return {
      isError: true,
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify({
            error: {
              code: err.code,
              message: err.message,
              details: err.details,
            },
          }),
        },
      ],
    };
  }
  const message = err instanceof Error ? err.message : 'Error inesperado en herramienta MCP';
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify({
          error: {
            code: 'MCP_TOOL_ERROR',
            message: sanitizeAssistantOutput(message),
          },
        }),
      },
    ],
  };
}

export function createAutoCareMcpServer(
  db: DbClient,
  config: Pick<AppConfig, 'NOTIFICATION_MODE'>,
): McpServer {
  const server = new McpServer({
    name: 'autocare-preventivo-mcp',
    version: '1.0.0',
  });

  const vehicleScopeShape = {
    userId: z.string().uuid().describe('UUID del propietario autenticado'),
    vehicleId: z.string().uuid().describe('UUID del vehículo perteneciente al usuario'),
  };

  const handleGetVehicleStatus = async (args: { userId: string; vehicleId: string }) => {
    try {
      const detail = await getVehicleDetail(db, args.vehicleId, args.userId);
      return formatToolSuccess({
        vehicle: {
          id: detail.vehicle.id,
          alias: detail.vehicle.alias,
          make: detail.vehicle.make,
          model: detail.vehicle.model,
          year: detail.vehicle.year,
          current_odometer_km: detail.vehicle.current_odometer_km,
          avg_km_per_day: detail.vehicle.avg_km_per_day,
          health_score_pct: detail.vehicle.health_score_pct,
          summary: detail.vehicle.summary,
        },
        plans: detail.plans.map((p) => ({
          id: p.id,
          title: p.title,
          category: p.category,
          trigger_type: p.trigger_type,
          status: p.status,
          next_due_km: p.next_due_km,
          next_due_date: p.next_due_date,
          projected_due_date: p.projected_due_date,
          remaining_km: p.remaining_km,
          remaining_days: p.remaining_days,
        })),
      });
    } catch (err) {
      return formatToolError(err);
    }
  };

  server.registerTool(
    'get_vehicle_preventive_status',
    {
      title: 'Estado Preventivo del Vehículo',
      description:
        'Consulta el estado semáforo (OK, DUE_SOON, OVERDUE), salud porcentual y odómetro de un vehículo aislado por userId.',
      inputSchema: vehicleScopeShape,
    },
    handleGetVehicleStatus,
  );

  server.registerTool(
    'get_vehicle_status',
    {
      title: 'Estado del Vehículo (Alias)',
      description:
        'Consulta el estado preventivo y planes activos de un vehículo perteneciente a userId.',
      inputSchema: vehicleScopeShape,
    },
    handleGetVehicleStatus,
  );

  const handleProjectMaintenance = async (args: {
    userId: string;
    vehicleId: string;
    onlyDue?: boolean;
  }) => {
    try {
      const detail = await getVehicleDetail(db, args.vehicleId, args.userId);
      const filtered = args.onlyDue
        ? detail.plans.filter((p) => p.status === 'OVERDUE' || p.status === 'DUE_SOON')
        : detail.plans;
      return formatToolSuccess({
        vehicle_id: detail.vehicle.id,
        alias: detail.vehicle.alias,
        current_odometer_km: detail.vehicle.current_odometer_km,
        avg_km_per_day: detail.vehicle.avg_km_per_day,
        projections: filtered.map((p) => ({
          plan_id: p.id,
          title: p.title,
          status: p.status,
          remaining_km: p.remaining_km,
          remaining_days: p.remaining_days,
          projected_due_date: p.projected_due_date,
        })),
      });
    } catch (err) {
      return formatToolError(err);
    }
  };

  const projectShape = {
    userId: z.string().uuid(),
    vehicleId: z.string().uuid(),
    onlyDue: z.boolean().optional().default(false),
  };

  server.registerTool(
    'project_next_maintenance',
    {
      title: 'Proyectar Próximo Mantenimiento',
      description:
        'Proyecta las fechas estimadas de próximos mantenimientos usando avg_km_per_day del vehículo.',
      inputSchema: projectShape,
    },
    handleProjectMaintenance,
  );

  server.registerTool(
    'list_due_plans',
    {
      title: 'Listar Planes Próximos o Vencidos',
      description:
        'Lista los planes preventivos en estado DUE_SOON o OVERDUE (o todos) para un vehículo.',
      inputSchema: {
        userId: z.string().uuid(),
        vehicleId: z.string().uuid(),
        onlyDue: z.boolean().optional().default(true),
      },
    },
    handleProjectMaintenance,
  );

  const odometerShape = {
    userId: z.string().uuid(),
    vehicleId: z.string().uuid(),
    reading_km: z.number().int().min(0).max(2_000_000),
    is_correction: z.boolean().optional().default(false),
    correction_reason: z.string().max(300).optional(),
  };

  const handleLogOdometer = async (args: {
    userId: string;
    vehicleId: string;
    reading_km: number;
    is_correction?: boolean;
    correction_reason?: string;
  }) => {
    try {
      if (args.correction_reason) {
        const safety = inspectPromptSafety(args.correction_reason);
        if (safety.blocked) {
          throw new DomainError(
            'PROMPT_INJECTION_DETECTED',
            'Texto rechazado por política de seguridad.',
            400,
          );
        }
      }

      const result = await recordOdometerReading(db, args.vehicleId, args.userId, {
        reading_km: args.reading_km,
        is_correction: args.is_correction ?? false,
        correction_reason: args.correction_reason ?? null,
        source: 'mcp',
      });

      return formatToolSuccess({
        reading: result.reading,
        vehicle: {
          id: result.vehicle.id,
          current_odometer_km: result.vehicle.current_odometer_km,
          avg_km_per_day: result.vehicle.avg_km_per_day,
        },
        plans_summary: result.plans.map((p) => ({
          id: p.id,
          title: p.title,
          status: p.status,
          projected_due_date: p.projected_due_date,
        })),
      });
    } catch (err) {
      return formatToolError(err);
    }
  };

  server.registerTool(
    'log_odometer_reading',
    {
      title: 'Registrar Lectura de Odómetro',
      description:
        'Registra una lectura de odómetro aplicando validación monotónica (RN-01) y recalcula planes.',
      inputSchema: odometerShape,
    },
    handleLogOdometer,
  );

  server.registerTool(
    'register_odometer_reading',
    {
      title: 'Registrar Odómetro (Alias)',
      description:
        'Registra una nueva lectura de kilometraje para un vehículo del usuario.',
      inputSchema: odometerShape,
    },
    handleLogOdometer,
  );

  server.registerTool(
    'get_cost_summary',
    {
      title: 'Resumen de Costos y KPIs',
      description:
        'Calcula salud %, gasto total, costo por km, cumplimiento y desglose por categoría.',
      inputSchema: {
        userId: z.string().uuid(),
        vehicleId: z.string().uuid().optional(),
      },
    },
    async (args) => {
      try {
        const report = await getDashboardReport(db, args.userId, args.vehicleId);
        return formatToolSuccess({
          scope: report.scope,
          kpis: report.kpis,
          monthly_spend: report.monthly_spend,
          spend_by_category: report.spend_by_category,
        });
      } catch (err) {
        return formatToolError(err);
      }
    },
  );

  server.registerTool(
    'evaluate_due_alerts',
    {
      title: 'Evaluar Alertas Preventivas',
      description:
        'Evalúa planes DUE_SOON/OVERDUE e inserta alertas deduplicadas en notifications_log.',
      inputSchema: {
        userId: z.string().uuid(),
        vehicleId: z.string().uuid().optional(),
      },
    },
    async (args) => {
      try {
        const result = await evaluateRemindersForUser(db, config, args.userId, {
          vehicleId: args.vehicleId,
          channel: 'in_app',
        });
        return formatToolSuccess(result);
      } catch (err) {
        return formatToolError(err);
      }
    },
  );

  return server;
}

async function main(): Promise<void> {
  const config = loadConfig();
  const db = createDbClient(config);
  await runMigrations(db);

  const server = createAutoCareMcpServer(db, config);
  const transport = new StdioServerTransport();
  await server.connect(transport);

  const shutdown = async () => {
    await server.close();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown();
  });
  process.on('SIGTERM', () => {
    void shutdown();
  });
}

const isMain =
  typeof process.argv[1] === 'string' &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  main().catch((err: unknown) => {
    console.error('Failed to start MCP server:', err);
    process.exit(1);
  });
}
