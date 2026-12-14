import { execSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * Antes de todos los tests: una base SQLite nueva y vacía en una carpeta temporal, con las
 * migraciones aplicadas. Nunca toca el archivo de datos real. Es la plantilla: cada fichero de
 * test trabaja sobre su propia copia (`base-por-fichero.ts`). `global-teardown.ts` borra la
 * carpeta entera.
 */
export default function globalSetup(): void {
  const dir = mkdtempSync(join(tmpdir(), "patio-tiro-test-"));
  const plantilla = join(dir, "test.db");
  const databaseUrl = `file:${plantilla.replace(/\\/g, "/")}`;

  process.env.PATIO_TIRO_TEST_DIR = dir;
  process.env.PATIO_TIRO_TEST_PLANTILLA = plantilla;
  process.env.DATABASE_URL = databaseUrl;
  process.env.NODE_ENV = "test";

  execSync("pnpm exec prisma migrate deploy", {
    cwd: resolve(__dirname, "..", "..", ".."),
    env: process.env,
    stdio: "ignore",
  });
}
