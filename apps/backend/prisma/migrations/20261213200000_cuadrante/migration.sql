-- AlterTable
ALTER TABLE "Unidad" ADD COLUMN "catalogo" INTEGER;
ALTER TABLE "Unidad" ADD COLUMN "codigoCuadrante" TEXT;
ALTER TABLE "Unidad" ADD COLUMN "presentes" INTEGER;

-- CreateTable
CREATE TABLE "Convocatoria" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tip" TEXT,
    "apellidos" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "empleo" TEXT NOT NULL,
    "fecha" TEXT NOT NULL,
    "practica" TEXT NOT NULL,
    "unidadCodigo" TEXT,
    "actividadAnio" INTEGER NOT NULL,
    "actividadNumero" INTEGER NOT NULL,
    "pestana" TEXT NOT NULL,
    "fila" INTEGER NOT NULL
);

-- CreateIndex
CREATE INDEX "Convocatoria_actividadAnio_actividadNumero_idx" ON "Convocatoria"("actividadAnio", "actividadNumero");

-- CreateIndex
CREATE INDEX "Convocatoria_tip_idx" ON "Convocatoria"("tip");

