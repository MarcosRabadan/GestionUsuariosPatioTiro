import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { createTestApp } from "../support/test-app";

describe("la web compilada se sirve desde el mismo puerto", () => {
  let app: INestApplication<App>;
  let tempDir: string;
  let webDist: string;

  beforeAll(async () => {
    // Una carpeta con punto en la ruta, como `.claude/worktrees`: no debe impedir servir la web.
    tempDir = mkdtempSync(join(tmpdir(), "patio-tiro-web-"));
    webDist = join(tempDir, ".carpeta-con-punto", "dist");
    mkdirSync(webDist, { recursive: true });
    writeFileSync(join(webDist, "index.html"), "<html>web del patio de tiro</html>");
    mkdirSync(join(webDist, "assets"));
    writeFileSync(join(webDist, "assets", "app.js"), "console.log('app');");
    process.env.WEB_DIST_DIR = webDist;
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
    delete process.env.WEB_DIST_DIR;
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("sirve la página de inicio", async () => {
    const response = await request(app.getHttpServer()).get("/").expect(200);
    expect(response.text).toContain("web del patio de tiro");
  });

  it("sirve los archivos de la web", async () => {
    const response = await request(app.getHttpServer()).get("/assets/app.js").expect(200);
    expect(response.text).toContain("console.log");
  });

  it("devuelve index.html en las rutas de la web, que resuelve React Router", async () => {
    const response = await request(app.getHttpServer()).get("/una/ruta/de/la/web").expect(200);
    expect(response.text).toContain("web del patio de tiro");
  });

  it("deja la API intacta", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/health").expect(200);
    expect(response.body).toEqual({ status: "ok", database: "up" });
  });

  it("responde 404 en una ruta de la API que no existe, sin devolver la web", async () => {
    await request(app.getHttpServer()).get("/api/v1/no-existe").expect(404);
  });
});
