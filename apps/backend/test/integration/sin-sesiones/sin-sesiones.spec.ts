import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libros inventados: ningún dato es real.
function fila(fecha: string, unidad: string, tip: string, practica: string, apellidos: string) {
  return [serieExcel(fecha), unidad, "GC", apellidos, "ANA", tip, practica] as FilaDeLibro;
}

/**
 * - V1: tiro y patio en la 1ª Actividad 2026 y nada en la 2ª → Sin Sesiones en la 2ª.
 * - V2: pasó de NUS (1ª 2025) a SSM (1ª 2026) y nada en la 2ª 2026 → Sin Sesiones, en SSM.
 * - P1: Sesiones en la 1ª y en la 2ª → Pendiente en la 2ª, no Sin Sesiones.
 * - N1: solo tiene Sesiones en la 2ª → no tiene Actividades anteriores.
 */
function libro(): Buffer {
  return construirLibro({
    "DICIEMBRE 26  2026": [["CUADRANTE DE DICIEMBRE"]],
    NUS: [
      CABECERA_REGISTRO,
      fila("2025-03-10", "NUS", "V2", "TIRO", "VETERANO DOS"),
      fila("2026-03-10", "NUS", "V1", "TIRO", "VETERANO UNO"),
      fila("2026-03-12", "NUS", "V1", "PATIO", "VETERANO UNO"),
      fila("2026-03-10", "NUS", "P1", "TIRO", "PRESENTE"),
      fila("2026-10-10", "NUS", "P1", "TIRO", "PRESENTE"),
      fila("2026-10-10", "NUS", "N1", "TIRO", "NUEVO"),
    ],
    SSM: [CABECERA_REGISTRO, fila("2026-04-01", "SSM", "V2", "TIRO", "VETERANO DOS")],
  });
}

interface AgenteSinSesiones {
  tip: string;
  unidad: { codigo: string };
  ultimaActividad: { anio: number; numero: number };
  ultimaSesion: string;
}

describe("Sin Sesiones y Bajas", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
    const prisma = app.get(PrismaService);
    await prisma.baja.deleteMany();
    await importar(libro());
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();

  async function importar(buffer: Buffer) {
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", buffer, "jornadas.xls")
      .expect(201);
    await request(servidor()).post(`/api/v1/importaciones/${subida.body.id}/confirmar`).expect(201);
  }

  async function sinSesiones(query: Record<string, string> = {}, ruta = "2026/2") {
    const respuesta = await request(servidor())
      .get(`/api/v1/actividades/${ruta}/sin-sesiones`)
      .query(query)
      .expect(200);
    return respuesta.body as {
      unidades: { codigo: string }[];
      agentes: AgenteSinSesiones[];
      deBaja: AgenteSinSesiones[];
    };
  }

  const tips = (agentes: AgenteSinSesiones[]) => agentes.map((a) => a.tip);

  it("lista a quien tiene Sesiones en Actividades anteriores y ninguna en la consultada", async () => {
    const { agentes, deBaja } = await sinSesiones();
    // Por Unidad y apellidos: V1 en NUS, V2 en SSM.
    expect(tips(agentes)).toEqual(["V1", "V2"]);
    expect(deBaja).toEqual([]);
    expect(agentes.find((a) => a.tip === "V1")).toMatchObject({
      unidad: { codigo: "NUS" },
      ultimaActividad: { anio: 2026, numero: 1 },
      ultimaSesion: "2026-03-12",
    });
  });

  it("un Agente Sin Sesiones no aparece en el estado de la Actividad (ni como Pendiente)", async () => {
    const estado = await request(servidor()).get("/api/v1/actividades/2026/2/estado").expect(200);
    const enEstado = estado.body.agentes.map((a: { tip: string }) => a.tip);
    expect(enEstado).toEqual(expect.arrayContaining(["P1", "N1"]));
    expect(enEstado).not.toContain("V1");
    expect(enEstado).not.toContain("V2");
  });

  it("solo cuentan las Actividades anteriores a la consultada", async () => {
    // En la 1ª 2026, V1, V2 y P1 tienen Sesiones; N1 solo en una posterior.
    expect(tips((await sinSesiones({}, "2026/1")).agentes)).toEqual([]);
    // En la 1ª 2025 nadie tiene Actividades anteriores.
    expect(tips((await sinSesiones({}, "2025/1")).agentes)).toEqual([]);
  });

  it("su Unidad es la de su Sesión más reciente y se puede filtrar por ella", async () => {
    const { agentes, unidades } = await sinSesiones();
    expect(agentes.find((a) => a.tip === "V2")).toMatchObject({ unidad: { codigo: "SSM" } });
    expect(unidades.map((u) => u.codigo)).toEqual(["NUS", "SSM"]);

    const filtrada = await sinSesiones({ unidad: "SSM" });
    expect(tips(filtrada.agentes)).toEqual(["V2"]);
    expect(filtrada.unidades.map((u) => u.codigo)).toEqual(["NUS", "SSM"]);
  });

  async function ponerBaja(tip: string, desde: string, hasta?: string): Promise<number> {
    const respuesta = await request(servidor())
      .post(`/api/v1/agentes/${tip}/bajas`)
      .send({ desde, ...(hasta ? { hasta } : {}) })
      .expect(201);
    return respuesta.body.id as number;
  }

  const quitarBaja = (id: number) => request(servidor()).delete(`/api/v1/bajas/${id}`).expect(204);

  it("quien tiene una Baja que afecta a la Actividad no es Sin Sesiones: va aparte", async () => {
    const id = await ponerBaja("v-1", "2026-10-01");
    let lista = await sinSesiones();
    expect(tips(lista.agentes)).toEqual(["V2"]);
    expect(tips(lista.deBaja)).toEqual(["V1"]);

    await quitarBaja(id);
    lista = await sinSesiones();
    expect(tips(lista.agentes)).toContain("V1");
    expect(lista.deBaja).toEqual([]);
  });

  it("una Baja que no se solapa con la Actividad consultada no cuenta", async () => {
    // Acaba en junio: afecta a la 1ª Actividad 2026, no a la 2ª.
    const id = await ponerBaja("V1", "2026-05-01", "2026-06-15");
    const lista = await sinSesiones();
    expect(tips(lista.agentes)).toEqual(["V1", "V2"]);
    expect(lista.deBaja).toEqual([]);
    await quitarBaja(id);
  });

  it("la Baja sobrevive a una nueva importación", async () => {
    const id = await ponerBaja("V1", "2026-09-01");
    await importar(libro());
    const lista = await sinSesiones();
    expect(tips(lista.agentes)).toEqual(["V2"]);
    expect(tips(lista.deBaja)).toEqual(["V1"]);
    await quitarBaja(id);
  });

  it("rechaza una Actividad que no es la 1ª ni la 2ª", async () => {
    await request(servidor()).get("/api/v1/actividades/2026/3/sin-sesiones").expect(400);
  });
});
