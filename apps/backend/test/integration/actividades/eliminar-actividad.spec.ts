import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { UNIDADES } from "../../../src/libro/interpretacion/unidades";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { createTestApp } from "../support/test-app";

// Datos inventados: ningún dato es real.
describe("Eliminar una Actividad", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  function sesion(fecha: string, practica: string, origen = "EXCEL") {
    const mes = Number(fecha.slice(5, 7));
    const anio = Number(fecha.slice(0, 4));
    return {
      fecha,
      practica,
      unidadCodigo: "NUS",
      actividadAnio: mes === 1 ? anio - 1 : anio,
      actividadNumero: mes >= 2 && mes <= 6 ? 1 : 2,
      origen,
      pestana: origen === "EXCEL" ? "NUS" : null,
      fila: origen === "EXCEL" ? 1 : null,
    };
  }

  function convocatoria(tip: string, fecha: string, actividadNumero: number) {
    return {
      tip,
      apellidos: "PRUEBA",
      nombre: "UNO",
      empleo: "GC",
      fecha,
      practica: "TIRO",
      unidadCodigo: "NUS",
      actividadAnio: 2026,
      actividadNumero,
      pestana: "CUADRANTE",
      fila: 1,
    };
  }

  beforeEach(async () => {
    await prisma.sesion.deleteMany();
    await prisma.agente.deleteMany();
    await prisma.convocatoria.deleteMany();
    await prisma.sesionEliminada.deleteMany();
    await prisma.baja.deleteMany();
    for (const u of UNIDADES) {
      const datos = { nombre: u.nombre, burocratica: u.burocratica };
      await prisma.unidad.upsert({
        where: { codigo: u.codigo },
        create: { codigo: u.codigo, ...datos },
        update: datos,
      });
    }
    // A tiene Sesiones en las dos Actividades de 2026; B solo en la 2ª (una de ellas manual).
    await prisma.agente.create({
      data: {
        tip: "A11111A",
        apellidos: "ALFA ALFA",
        nombre: "ANA",
        empleo: "GC",
        sesiones: { create: [sesion("2026-03-05", "PATIO"), sesion("2026-10-01", "TIRO")] },
      },
    });
    await prisma.agente.create({
      data: {
        tip: "B22222B",
        apellidos: "BETA BETA",
        nombre: "BEA",
        empleo: "GC",
        sesiones: {
          create: [sesion("2026-10-02", "TIRO"), sesion("2027-01-15", "PATIO", "MANUAL")],
        },
      },
    });
    await prisma.convocatoria.createMany({
      data: [
        convocatoria("A11111A", "2026-03-10", 1),
        convocatoria("B22222B", "2026-11-10", 2),
        convocatoria("A11111A", "2026-12-10", 2),
      ],
    });
    await prisma.sesionEliminada.createMany({
      data: [
        {
          tip: "A11111A",
          fecha: "2026-04-01",
          practica: "TIRO",
          unidadCodigo: "NUS",
          origen: "EXCEL",
        },
        {
          tip: "A11111A",
          fecha: "2026-11-01",
          practica: "TIRO",
          unidadCodigo: "NUS",
          origen: "EXCEL",
        },
      ],
    });
    await prisma.baja.create({ data: { tip: "B22222B", desde: "2026-09-01" } });
  });

  function eliminar(anio: number | string, numero: number | string) {
    return request(app.getHttpServer()).delete(`/api/v1/actividades/${anio}/${numero}`);
  }

  it("borra sus Sesiones (también las manuales), sus Convocatorias y sus Sesiones eliminadas", async () => {
    const respuesta = await eliminar(2026, 2).expect(200);

    expect(respuesta.body).toEqual({ sesiones: 3, convocatorias: 2, agentes: 1 });
    const actividades = await request(app.getHttpServer()).get("/api/v1/actividades").expect(200);
    expect(actividades.body.map((a: { numero: number }) => a.numero)).toEqual([1]);
    expect(await prisma.sesion.count()).toBe(1);
    expect(await prisma.convocatoria.count()).toBe(1);
    expect((await prisma.sesionEliminada.findMany()).map((s) => s.fecha)).toEqual(["2026-04-01"]);
  });

  it("borra a los Agentes que se quedan sin ninguna Sesión, pero no las Bajas", async () => {
    await eliminar(2026, 2).expect(200);

    expect((await prisma.agente.findMany()).map((a) => a.tip)).toEqual(["A11111A"]);
    expect(await prisma.baja.count()).toBe(1);
  });

  it("no toca la otra Actividad", async () => {
    await eliminar(2026, 1).expect(200);

    const estado = await request(app.getHttpServer())
      .get("/api/v1/actividades/2026/2/estado")
      .expect(200);
    expect(estado.body.total).toBe(2);
  });

  it("una Actividad sin Sesiones no borra nada", async () => {
    const respuesta = await eliminar(2025, 1).expect(200);
    expect(respuesta.body).toEqual({ sesiones: 0, convocatorias: 0, agentes: 0 });
  });

  it("rechaza una Actividad que no es la 1ª ni la 2ª", async () => {
    await eliminar(2026, 3).expect(400);
  });
});
