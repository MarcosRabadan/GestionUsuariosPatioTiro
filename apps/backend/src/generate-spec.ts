import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";
import { PrismaModule } from "./prisma/prisma.module";
import { PublicApiModule } from "./public-api.module";
import { API_PREFIX, buildOpenApiDocument } from "./swagger";

// Igual que AppModule pero sin validar el entorno: la especificación se genera
// también en CI, donde no hay .env.local ni base de datos.
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
    ThrottlerModule.forRoot([]),
    PrismaModule,
    PublicApiModule,
  ],
})
class SpecModule {}

// El modo preview solo lee los metadatos: no crea servicios ni conecta a nada.
async function main(): Promise<void> {
  const app = await NestFactory.create(SpecModule, { preview: true, logger: false });
  app.setGlobalPrefix(API_PREFIX);
  const document = buildOpenApiDocument(app);
  const target = resolve(__dirname, "..", "openapi.json");
  writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`);
  await app.close();
  console.log(`openapi.json generado (${Object.keys(document.paths).length} rutas)`);
}

void main();
