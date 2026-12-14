import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { createTestApp } from "../support/test-app";

// Sin datos: la base está vacía, como antes de importar ningún Excel.
describe("Opciones del alta de un Agente manual", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
    const prisma = app.get(PrismaService);
    await prisma.sesion.deleteMany();
    await prisma.agente.deleteMany();
    await prisma.unidad.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  it("ofrece Actividades y Unidades aunque no se haya importado ningún Excel", async () => {
    const { body } = await request(app.getHttpServer())
      .get("/api/v1/agentes-manuales/opciones")
      .expect(200);

    expect(body.actividades.length).toBeGreaterThanOrEqual(6);
    expect(body.actividades[0].enCurso || body.actividades[0].numero === 1).toBe(true);
    expect(
      body.actividades.filter((a: { enCurso: boolean }) => a.enCurso).length,
    ).toBeLessThanOrEqual(1);
    expect(body.unidades).toEqual(
      expect.arrayContaining([
        { codigo: "NUS", nombre: "NUS", burocratica: false },
        expect.objectContaining({ burocratica: true }),
      ]),
    );
  });
});
