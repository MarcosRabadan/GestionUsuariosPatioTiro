-- CreateTable
CREATE TABLE "Baja" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tip" TEXT NOT NULL,
    "desde" TEXT NOT NULL,
    "hasta" TEXT
);

-- CreateIndex
CREATE INDEX "Baja_tip_idx" ON "Baja"("tip");

-- La Baja sustituye al Descarte: cada Descarte pasa a ser una Baja desde el día en que se
-- descartó y sin fecha hasta. Prisma guarda la fecha en milisegundos; un DEFAULT de SQLite, como
-- texto «AAAA-MM-DD HH:MM:SS».
INSERT INTO "Baja" ("tip", "desde")
SELECT "tip",
       CASE WHEN typeof("fecha") IN ('integer', 'real')
            THEN strftime('%Y-%m-%d', "fecha" / 1000, 'unixepoch')
            ELSE substr("fecha", 1, 10)
       END
FROM "Descarte"
ORDER BY "tip";

-- DropTable
DROP TABLE "Descarte";
