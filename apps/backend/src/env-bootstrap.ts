import { resolve } from "node:path";

// Carga `.env.local` antes que nada (incluido `@prisma/client`, que lee `.env` al importarse).
// `process.loadEnvFile` no pisa variables ya definidas, así que el entorno real siempre gana.
if (process.env.NODE_ENV !== "production") {
  try {
    process.loadEnvFile(resolve(process.cwd(), ".env.local"));
  } catch {
    // `.env.local` es opcional.
  }
}
