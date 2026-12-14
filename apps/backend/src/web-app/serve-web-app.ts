import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { NextFunction, Request, Response } from "express";

/** Carpeta de la web compilada (`apps/web-app/dist`), igual desde `src/` que desde `dist/`. */
const DEFAULT_WEB_DIST_DIR = resolve(__dirname, "..", "..", "..", "web-app", "dist");

function isApiPath(path: string): boolean {
  return path === "/api" || path.startsWith("/api/");
}

/**
 * El backend sirve también la web ya compilada, desde el mismo puerto.
 * Fuera de `/api` devuelve el archivo pedido o, si no existe, `index.html`: las rutas de la web
 * las resuelve React Router. Sin web compilada no sirve nada (desarrollo y tests de la API).
 */
export function serveWebApp(
  app: NestExpressApplication,
  webDistDir = process.env.WEB_DIST_DIR || DEFAULT_WEB_DIST_DIR,
): void {
  const indexHtml = join(webDistDir, "index.html");
  if (!existsSync(indexHtml)) return;

  app.useStaticAssets(webDistDir, { index: false });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET" || isApiPath(req.path)) return next();
    // Con `root`, `send` solo revisa la ruta relativa: la carpeta del proyecto puede tener puntos.
    res.sendFile("index.html", { root: webDistDir });
  });
}
