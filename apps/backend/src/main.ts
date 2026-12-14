import "./env-bootstrap";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { configureApp } from "./app-setup";
import { buildOpenApiDocument } from "./swagger";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  SwaggerModule.setup("api/docs", app, buildOpenApiDocument(app));

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port, "127.0.0.1");
  console.log(`Patio y Tiro en http://127.0.0.1:${port}`);
}

void bootstrap();
