import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { createTestApp } from "../support/test-app";

// Datos inventados: ningún dato es real.
describe("Empleos para el alta de un Agente manual", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await prisma.sesion.deleteMany();
    await prisma.agente.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  const empleos = () => request(app.getHttpServer()).get("/api/v1/agentes-manuales/empleos");

  it("sin Agentes no hay Empleos", async () => {
    const respuesta = await empleos().expect(200);
    expect(respuesta.body).toEqual([]);
  });

  it("lista los Empleos de los Agentes, una vez cada uno, en orden y sin vacíos", async () => {
    await prisma.agente.createMany({
      data: [
        { tip: "A11111A", apellidos: "UNO", nombre: "ANA", empleo: "GC" },
        { tip: "B22222B", apellidos: "DOS", nombre: "EVA", empleo: "CABO 1º" },
        { tip: "C33333C", apellidos: "TRES", nombre: "LUIS", empleo: "GC" },
        { tip: "D44444D", apellidos: "CUATRO", nombre: "PEPE", empleo: "" },
      ],
    });

    const respuesta = await empleos().expect(200);
    expect(respuesta.body).toEqual(["CABO 1º", "GC"]);
  });
});
