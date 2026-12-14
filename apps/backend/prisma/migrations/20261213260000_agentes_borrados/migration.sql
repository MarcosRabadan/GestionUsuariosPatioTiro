-- AlterTable
ALTER TABLE "Importacion" ADD COLUMN "libro" TEXT;

-- CreateTable
CREATE TABLE "AgenteBorrado" (
    "tip" TEXT NOT NULL PRIMARY KEY,
    "apellidos" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "empleo" TEXT NOT NULL,
    "sesiones" INTEGER NOT NULL,
    "sesionesManuales" TEXT NOT NULL,
    "borrado" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
