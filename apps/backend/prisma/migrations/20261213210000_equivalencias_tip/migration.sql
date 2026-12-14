-- CreateTable
CREATE TABLE "EquivalenciaTip" (
    "tipErroneo" TEXT NOT NULL PRIMARY KEY,
    "tipCorrecto" TEXT NOT NULL,
    "creada" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "TipDudosoRevisado" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "clave" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "tipA" TEXT NOT NULL,
    "nombreA" TEXT NOT NULL,
    "tipB" TEXT NOT NULL,
    "nombreB" TEXT NOT NULL,
    "creado" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "TipDudosoRevisado_clave_key" ON "TipDudosoRevisado"("clave");

