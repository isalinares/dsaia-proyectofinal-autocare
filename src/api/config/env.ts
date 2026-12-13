import { z } from 'zod';

const EnvSchema = z.object({
  DB_DRIVER: z.enum(['pglite', 'postgres']).default('pglite'),
  PGLITE_DATA_DIR: z.string().default('./data/autocare-pg'),
  DATABASE_URL: z
    .string()
    .default('postgres://autocare:autocare_dev@localhost:5432/autocare'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  HOST: z.string().default('127.0.0.1'),
  JWT_SECRET: z
    .string()
    .min(16)
    .default('dev-autocare-jwt-secret-change-in-production-32chars'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  LOCAL_UPLOAD_DIR: z.string().default('./uploads'),
  NOTIFICATION_MODE: z.enum(['simulated', 'smtp']).default('simulated'),
  OLLAMA_BASE_URL: z.string().default('http://127.0.0.1:11434'),
  OLLAMA_MODEL: z.string().default('llama3.2'),
  OLLAMA_ENABLED: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? true : v !== 'false')),
  AUTO_MIGRATE_AND_SEED: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
});

export type AppConfig = z.infer<typeof EnvSchema>;

export function loadConfig(overrides?: Partial<Record<string, string | undefined>>): AppConfig {
  const merged = {
    ...process.env,
    ...(overrides ?? {}),
  };
  const parsed = EnvSchema.safeParse(merged);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
  }
  return parsed.data;
}
