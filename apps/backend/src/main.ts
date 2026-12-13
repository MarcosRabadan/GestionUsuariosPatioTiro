import "./env-bootstrap";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { API_PREFIX, buildOpenApiDocument } from "./swagger";

const LOCAL_ORIGINS = ["http://localhost:3000", "http://localhost:3001"];

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix(API_PREFIX);

  const deployed = (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors({ origin: [...LOCAL_ORIGINS, ...deployed] });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  SwaggerModule.setup("api/docs", app, buildOpenApiDocument(app));

  await app.listen(Number(process.env.PORT ?? 4000));
}

void bootstrap();
