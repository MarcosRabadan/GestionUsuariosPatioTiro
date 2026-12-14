import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import * as XLSX from "xlsx";
import { UNIDADES } from "../../../src/libro/interpretacion/unidades";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { createTestApp } from "../support/test-app";

// Datos inventados: ningún dato es real.
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

describe("Exportar Pendientes a Excel", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);

    await prisma.convocatoria.deleteMany();
    await prisma.sesion.deleteMany();
    await prisma.agente.deleteMany();
    for (const u of UNIDADES) {
      const datos = { nombre: u.nombre, burocratica: u.burocratica };
      await prisma.unidad.upsert({
        where: { codigo: u.codigo },
        create: { codigo: u.codigo, ...datos },
        update: datos,
      });
    }

    const sesion = (fecha: string, practica: string, unidad: string, fila: number) => ({
      fecha,
      practica,
      unidadCodigo: unidad,
      actividadAnio: 2026,
      actividadNumero: 2,
      pestana: unidad,
      fila,
    });
    const agentes = [
      // Cumple: no sale.
      {
        tip: "A1",
        apellidos: "COMPLETO",
        nombre: "ANA",
        empleo: "GC",
        sesiones: [sesion("2026-10-01", "TIRO", "NUS", 1), sesion("2026-10-08", "PATIO", "NUS", 2)],
      },
      // Pendiente de patio, convocado.
      {
        tip: "A2",
        apellidos: "SOLO TIRO",
        nombre: "LUIS",
        empleo: "CABO",
        sesiones: [sesion("2026-10-01", "TIRO", "NUS", 3)],
      },
      // Pendiente de tiro y patio, sin convocatoria.
      {
        tip: "A3",
        apellidos: "EXTENSIBLE",
        nombre: "EVA",
        empleo: "GC",
        sesiones: [sesion("2026-10-09", "EXTENSIBLE", "NUS", 4)],
      },
      // Pendiente de otra Unidad.
      {
        tip: "B1",
        apellidos: "OTRA UNIDAD",
        nombre: "PEPE",
        empleo: "SARGENTO",
        sesiones: [sesion("2026-10-05", "PATIO", "SSM", 5)],
      },
    ];
    for (const { sesiones, ...agente } of agentes) {
      await prisma.agente.create({ data: { ...agente, sesiones: { create: sesiones } } });
    }
    await prisma.convocatoria.create({
      data: {
        tip: "A2",
        apellidos: "SOLO TIRO",
        nombre: "LUIS",
        empleo: "CABO",
        fecha: "2026-11-20",
        practica: "PATIO",
        unidadCodigo: "NUS",
        actividadAnio: 2026,
        actividadNumero: 2,
        pestana: "NOVIEMBRE",
        fila: 1,
      },
    });
  });

  afterAll(async () => {
    await prisma.convocatoria.deleteMany();
    await app.close();
  });

  async function descargar(query: Record<string, string> = {}) {
    return request(app.getHttpServer())
      .get("/api/v1/actividades/2026/2/pendientes.xlsx")
      .query(query)
      .buffer(true)
      .parse((res, callback) => {
        const trozos: Buffer[] = [];
        res.on("data", (trozo: Buffer) => trozos.push(trozo));
        res.on("end", () => callback(null, Buffer.concat(trozos)));
      })
      .expect(200);
  }

  function filas(cuerpo: Buffer): string[][] {
    const libro = XLSX.read(cuerpo, { type: "buffer" });
    const hoja = libro.Sheets[libro.SheetNames[0]];
    return XLSX.utils.sheet_to_json<string[]>(hoja, { header: 1, defval: "", raw: false });
  }

  it("devuelve un .xlsx con solo los Pendientes de la Actividad", async () => {
    const respuesta = await descargar();

    expect(respuesta.headers["content-type"]).toContain(XLSX_MIME);
    expect(respuesta.headers["content-disposition"]).toContain(
      'filename="pendientes-2a-actividad-2026.xlsx"',
    );
    expect(filas(respuesta.body as Buffer)).toEqual([
      ["Unidad", "Empleo", "Apellidos", "Nombre", "TIP", "Le faltan", "Convocatoria"],
      ["NUS", "GC", "EXTENSIBLE", "EVA", "A3", "Tiro y Patio", ""],
      ["NUS", "CABO", "SOLO TIRO", "LUIS", "A2", "Patio", "20/11/2026 Patio"],
      ["SSM", "SARGENTO", "OTRA UNIDAD", "PEPE", "B1", "Tiro", ""],
    ]);
  });

  it("respeta el filtro de Unidad", async () => {
    const respuesta = await descargar({ unidad: "NUS" });

    expect(respuesta.headers["content-disposition"]).toContain(
      'filename="pendientes-2a-actividad-2026-NUS.xlsx"',
    );
    expect(filas(respuesta.body as Buffer).map((f) => f[4])).toEqual(["TIP", "A3", "A2"]);
  });

  it("rechaza una Actividad que no existe", async () => {
    await request(app.getHttpServer())
      .get("/api/v1/actividades/2026/3/pendientes.xlsx")
      .expect(400);
  });
});
