import { randomUUID } from "node:crypto";
import { copyFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Antes de cada fichero de test: su propia copia de la base vacía con las migraciones (la que
 * crea `global-setup.ts`). Así ningún fichero ve lo que ha dejado otro, sea cual sea el orden en
 * que Jest los ejecute.
 */
const dir = process.env.PATIO_TIRO_TEST_DIR;
const plantilla = process.env.PATIO_TIRO_TEST_PLANTILLA;
if (dir && plantilla) {
  const copia = join(dir, `test-${randomUUID()}.db`);
  copyFileSync(plantilla, copia);
  process.env.DATABASE_URL = `file:${copia.replace(/\\/g, "/")}`;
}
