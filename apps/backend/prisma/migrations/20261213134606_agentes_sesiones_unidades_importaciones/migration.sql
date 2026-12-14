-- CreateTable
CREATE TABLE "Agente" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tip" TEXT NOT NULL,
    "apellidos" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "empleo" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Unidad" (
    "codigo" TEXT NOT NULL PRIMARY KEY,
    "nombre" TEXT NOT NULL,
    "burocratica" BOOLEAN NOT NULL DEFAULT false
);

-- CreateTable
CREATE TABLE "Sesion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "agenteId" INTEGER NOT NULL,
    "fecha" TEXT NOT NULL,
    "practica" TEXT NOT NULL,
    "unidadCodigo" TEXT NOT NULL,
    "actividadAnio" INTEGER NOT NULL,
    "actividadNumero" INTEGER NOT NULL,
    "pestana" TEXT NOT NULL,
    "fila" INTEGER NOT NULL,
    CONSTRAINT "Sesion_agenteId_fkey" FOREIGN KEY ("agenteId") REFERENCES "Agente" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Sesion_unidadCodigo_fkey" FOREIGN KEY ("unidadCodigo") REFERENCES "Unidad" ("codigo") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Importacion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "fecha" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nombreFichero" TEXT NOT NULL,
    "sesiones" INTEGER NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Agente_tip_key" ON "Agente"("tip");

-- CreateIndex
CREATE INDEX "Sesion_actividadAnio_actividadNumero_idx" ON "Sesion"("actividadAnio", "actividadNumero");

-- CreateIndex
CREATE INDEX "Sesion_agenteId_idx" ON "Sesion"("agenteId");
