import { ValidationPipe } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { API_PREFIX } from "./swagger";
import { serveWebApp } from "./web-app/serve-web-app";

/** Configuración común de la app: la usan `main.ts` y los tests HTTP. */
export function configureApp(app: NestExpressApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  serveWebApp(app);
}
