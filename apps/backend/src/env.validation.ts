import { z } from "zod";

// Variables de entorno que el backend necesita. Añade aquí las nuevas.
const envSchema = z
  .object({
    DATABASE_URL: z.string().url(),
    JWT_SECRET: z.string().min(32, "debe tener al menos 32 caracteres"),
    JWT_EXPIRES_IN: z.string().default("8h"),
    CORS_ORIGINS: z.string().optional(),
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
  })
  .passthrough();

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Variables de entorno no válidas:\n${issues}`);
  }
  return result.data;
}
