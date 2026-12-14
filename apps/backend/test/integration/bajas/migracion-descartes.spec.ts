import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const MIGRACIONES = resolve(__dirname, "..", "..", "..", "prisma", "migrations");
const MIGRACION_BAJAS = "20261213240000_bajas";

/** Aplica, en orden, las migraciones que cumplen la condición. */
function aplicar(db: DatabaseSync, cual: (nombre: string) => boolean): void {
  for (const nombre of readdirSync(MIGRACIONES)
    .filter((n) => /^\d+_/.test(n))
    .sort()) {
    if (cual(nombre)) db.exec(readFileSync(join(MIGRACIONES, nombre, "migration.sql"), "utf8"));
  }
}

// Una base aparte, solo para este test, con las migraciones anteriores a las Bajas.
describe("migración del Descarte a la Baja", () => {
  let dir: string;
  let db: DatabaseSync;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "patio-tiro-migracion-"));
    db = new DatabaseSync(join(dir, "migracion.db"));
    aplicar(db, (nombre) => nombre < MIGRACION_BAJAS);
    // Como lo guarda Prisma (milisegundos) y como lo guarda el DEFAULT de SQLite (texto).
    const descartar = db.prepare('INSERT INTO "Descarte" ("tip", "fecha") VALUES (?, ?)');
    descartar.run("Z58871S", Date.UTC(2026, 10, 20, 10, 30));
    descartar.run("D88090A", "2026-03-05 08:00:00");
    aplicar(db, (nombre) => nombre >= MIGRACION_BAJAS);
  });

  afterAll(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("cada Descarte pasa a ser una Baja desde el día en que se descartó y sin fecha hasta", () => {
    const bajas = db.prepare('SELECT "tip", "desde", "hasta" FROM "Baja" ORDER BY "tip"').all();
    expect(bajas.map((b) => ({ ...b }))).toEqual([
      { tip: "D88090A", desde: "2026-03-05", hasta: null },
      { tip: "Z58871S", desde: "2026-11-20", hasta: null },
    ]);
  });

  it("la tabla del Descarte desaparece", () => {
    const tablas = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'Descarte'")
      .all();
    expect(tablas).toEqual([]);
  });
});
