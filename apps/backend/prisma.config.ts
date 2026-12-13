import { defineConfig } from "prisma/config";

// La CLI de Prisma solo lee `.env`; en local las variables viven en `.env.local`.
if (process.env.NODE_ENV !== "production") {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // `.env.local` es opcional.
  }
}
try {
  process.loadEnvFile(".env");
} catch {
  // `.env` es opcional.
}

export default defineConfig({
  migrations: {
    seed: "ts-node --transpile-only --project tsconfig.json prisma/seed.ts",
  },
});
