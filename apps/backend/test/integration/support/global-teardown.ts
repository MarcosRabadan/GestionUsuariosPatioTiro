import { rmSync } from "node:fs";

/** Después de todos los tests: borra la carpeta temporal con la plantilla y sus copias. */
export default function globalTeardown(): void {
  const dir = process.env.PATIO_TIRO_TEST_DIR;
  if (dir) rmSync(dir, { recursive: true, force: true });
}
