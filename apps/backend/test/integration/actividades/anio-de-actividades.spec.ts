import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { UNIDADES } from "../../../src/libro/interpretacion/unidades";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { createTestApp } from "../support/test-app";

// Datos inventados: ningún dato es real.
interface EnActividad {
  situacion: string;
  faltan: string[];
}

interface AgenteDelAnio {
  tip: string;
  unidad: { codigo: string };
  primera: EnActividad;
  segunda: EnActividad;
}

interface TotalDelAnio {
  unidad: { codigo: string };
  cumplenPrimera: number;
  cumplenSegunda: number;
  cumplenAmbas: number;
  presentes: number | null;
  catalogo: number | null;
}

type Sesion = [fecha: string, practica: string, unidad?: string];

const AMBAS: Sesion[] = [
  ["2026-03-10", "TIRO"],
  ["2026-03-12", "PATIO"],
  ["2026-10-10", "TIRO"],
  ["2026-10-12", "PATIO"],
];

/**
 * Año de Actividades 2026 (de febrero de 2026 a enero de 2027):
 * - P1: cumple la 1ª; en la 2ª solo tiro (Pendiente: falta patio).
 * - S1: cumple la 1ª y no tiene Sesiones en la 2ª.
 * - C1: cumple las dos.
 * - S2 (SSM): sin Sesiones en la 1ª; cumple la 2ª (con una Sesión de enero de 2027).
 * - B1: cumple las dos, pero tiene una Baja en octubre: de baja en la 2ª.
 * - B2: de baja en la 1ª y sin Sesiones en ella; Pendiente en la 2ª.
 * - V1: solo Sesiones de 2025: no está en el Total 2026.
 */
const AGENTES: { tip: string; apellidos: string; sesiones: Sesion[] }[] = [
  {
    tip: "P1",
    apellidos: "PENDIENTE SEGUNDA",
    sesiones: [
      ["2026-03-10", "TIRO"],
      ["2026-03-12", "PATIO"],
      ["2026-10-10", "TIRO"],
    ],
  },
  {
    tip: "S1",
    apellidos: "SIN SEGUNDA",
    sesiones: [
      ["2026-03-10", "TIRO"],
      ["2026-03-12", "PATIO"],
    ],
  },
  { tip: "C1", apellidos: "CUMPLE AMBAS", sesiones: AMBAS },
  {
    tip: "S2",
    apellidos: "SIN PRIMERA",
    sesiones: [
      ["2026-11-10", "TIRO", "SSM"],
      ["2027-01-12", "PATIO", "SSM"],
    ],
  },
  { tip: "B1", apellidos: "BAJA SEGUNDA", sesiones: AMBAS },
  { tip: "B2", apellidos: "BAJA PRIMERA", sesiones: [["2026-10-10", "TIRO"]] },
  { tip: "V1", apellidos: "VIEJO", sesiones: [["2025-03-10", "TIRO"]] },
];

describe("Año de Actividades", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await prisma.baja.deleteMany();
    await prisma.convocatoria.deleteMany();
    await prisma.sesion.deleteMany();
    await prisma.agente.deleteMany();
    for (const u of UNIDADES) {
      const datos = {
        nombre: u.nombre,
        burocratica: u.burocratica,
        catalogo: null,
        presentes: null,
        catalogoCorregido: null,
        presentesCorregido: null,
      };
      await prisma.unidad.upsert({
        where: { codigo: u.codigo },
        create: { codigo: u.codigo, ...datos },
        update: datos,
      });
    }
    // Presentes corregidos a mano: mandan sobre los del Excel.
    await prisma.unidad.update({
      where: { codigo: "NUS" },
      data: { catalogo: 12, presentes: 10, presentesCorregido: 8 },
    });
    for (const { sesiones, ...agente } of AGENTES) {
      await prisma.agente.create({
        data: {
          ...agente,
          nombre: "ANA",
          empleo: "GC",
          sesiones: {
            create: sesiones.map(([fecha, practica, unidad = "NUS"], fila) => {
              const anio = Number(fecha.slice(0, 4));
              const mes = Number(fecha.slice(5, 7));
              return {
                fecha,
                practica,
                unidadCodigo: unidad,
                actividadAnio: mes === 1 ? anio - 1 : anio,
                actividadNumero: mes >= 2 && mes <= 6 ? 1 : 2,
                pestana: unidad,
                fila,
              };
            }),
          },
        },
      });
    }
    await prisma.baja.createMany({
      data: [
        { tip: "B1", desde: "2026-10-01", hasta: "2026-10-31" },
        { tip: "B2", desde: "2026-03-01", hasta: "2026-04-30" },
      ],
    });
  });

  afterAll(async () => {
    await prisma.baja.deleteMany();
    await prisma.sesion.deleteMany();
    await prisma.agente.deleteMany();
    await prisma.unidad.update({
      where: { codigo: "NUS" },
      data: { catalogo: null, presentes: null, presentesCorregido: null },
    });
    await app.close();
  });

  async function total(query: Record<string, string> = {}) {
    const respuesta = await request(app.getHttpServer())
      .get("/api/v1/actividades/2026/total")
      .query(query)
      .expect(200);
    return respuesta.body as {
      anio: number;
      nombre: string;
      total: number;
      agentes: AgenteDelAnio[];
      totales: TotalDelAnio[];
      unidades: { codigo: string }[];
    };
  }

  const porTip = (agentes: AgenteDelAnio[], tip: string) => agentes.find((a) => a.tip === tip);

  it("reúne a los Agentes con Sesiones en la 1ª o en la 2ª Actividad del año", async () => {
    const respuesta = await total();
    expect(respuesta).toMatchObject({ anio: 2026, nombre: "Total 2026", total: 6 });
    expect(respuesta.agentes.map((a) => a.tip).sort()).toEqual(
      ["B1", "B2", "C1", "P1", "S1", "S2"].sort(),
    );
  });

  it("un Agente que cumple la 1ª y está Pendiente en la 2ª", async () => {
    expect(porTip((await total()).agentes, "P1")).toMatchObject({
      primera: { situacion: "CUMPLE", faltan: [] },
      segunda: { situacion: "PENDIENTE", faltan: ["PATIO"] },
    });
  });

  it("un Agente sin Sesiones en una de las dos Actividades", async () => {
    const { agentes } = await total();
    expect(porTip(agentes, "S1")).toMatchObject({
      primera: { situacion: "CUMPLE" },
      segunda: { situacion: "SIN_SESIONES", faltan: [] },
    });
    expect(porTip(agentes, "S2")).toMatchObject({
      unidad: { codigo: "SSM" },
      primera: { situacion: "SIN_SESIONES" },
      segunda: { situacion: "CUMPLE" },
    });
  });

  it("respeta las Bajas de cada Actividad, tenga o no Sesiones en ella", async () => {
    const { agentes } = await total();
    expect(porTip(agentes, "B1")).toMatchObject({
      primera: { situacion: "CUMPLE" },
      segunda: { situacion: "DE_BAJA" },
    });
    expect(porTip(agentes, "B2")).toMatchObject({
      primera: { situacion: "DE_BAJA" },
      segunda: { situacion: "PENDIENTE", faltan: ["PATIO"] },
    });
  });

  it("por Unidad, cuántos cumplen la 1ª, la 2ª y las dos frente a los Presentes corregidos", async () => {
    const { totales } = await total();
    expect(totales.find((t) => t.unidad.codigo === "NUS")).toEqual({
      unidad: expect.objectContaining({ codigo: "NUS" }),
      // P1, S1, C1 y B1; B2 está de baja en la 1ª.
      cumplenPrimera: 4,
      // Solo C1: B1 está de baja en la 2ª.
      cumplenSegunda: 1,
      cumplenAmbas: 1,
      presentes: 8,
      catalogo: 12,
    });
    expect(totales.find((t) => t.unidad.codigo === "SSM")).toMatchObject({
      cumplenPrimera: 0,
      cumplenSegunda: 1,
      cumplenAmbas: 0,
    });
  });

  it("«Solo Pendientes» incluye a quien estuvo Pendiente en alguna de las dos", async () => {
    const { agentes, total: cuantos } = await total({ soloPendientes: "true" });
    expect(agentes.map((a) => a.tip).sort()).toEqual(["B2", "P1"]);
    expect(cuantos).toBe(2);
  });

  it("filtra por Unidad, busca y pagina como una Actividad", async () => {
    expect((await total({ unidad: "SSM" })).agentes.map((a) => a.tip)).toEqual(["S2"]);
    expect((await total({ buscar: "baja" })).agentes.map((a) => a.tip).sort()).toEqual([
      "B1",
      "B2",
    ]);
    const pagina = await total({ porPagina: "4", pagina: "2" });
    expect(pagina).toMatchObject({ total: 6 });
    expect(pagina.agentes).toHaveLength(2);
    expect((await total()).unidades.map((u) => u.codigo)).toEqual(["NUS", "SSM"]);
  });
});
