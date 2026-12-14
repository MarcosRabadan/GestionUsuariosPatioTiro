-- CreateTable
CREATE TABLE "SesionEliminada" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tip" TEXT NOT NULL,
    "fecha" TEXT NOT NULL,
    "practica" TEXT NOT NULL,
    "unidadCodigo" TEXT NOT NULL,
    "origen" TEXT NOT NULL,
    "pestana" TEXT,
    "fila" INTEGER,
    "eliminada" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Sesion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "agenteId" INTEGER NOT NULL,
    "fecha" TEXT NOT NULL,
    "practica" TEXT NOT NULL,
    "unidadCodigo" TEXT NOT NULL,
    "actividadAnio" INTEGER NOT NULL,
    "actividadNumero" INTEGER NOT NULL,
    "origen" TEXT NOT NULL DEFAULT 'EXCEL',
    "pestana" TEXT,
    "fila" INTEGER,
    CONSTRAINT "Sesion_agenteId_fkey" FOREIGN KEY ("agenteId") REFERENCES "Agente" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Sesion_unidadCodigo_fkey" FOREIGN KEY ("unidadCodigo") REFERENCES "Unidad" ("codigo") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Sesion" ("actividadAnio", "actividadNumero", "agenteId", "fecha", "fila", "id", "pestana", "practica", "unidadCodigo") SELECT "actividadAnio", "actividadNumero", "agenteId", "fecha", "fila", "id", "pestana", "practica", "unidadCodigo" FROM "Sesion";
DROP TABLE "Sesion";
ALTER TABLE "new_Sesion" RENAME TO "Sesion";
CREATE INDEX "Sesion_actividadAnio_actividadNumero_idx" ON "Sesion"("actividadAnio", "actividadNumero");
CREATE INDEX "Sesion_agenteId_idx" ON "Sesion"("agenteId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "SesionEliminada_tip_fecha_practica_key" ON "SesionEliminada"("tip", "fecha", "practica");

