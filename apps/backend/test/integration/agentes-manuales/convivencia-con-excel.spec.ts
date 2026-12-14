import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import * as XLSX from "xlsx";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Datos inventados: ningún dato es real. Los TIP y nombres son propios de este fichero.
const SEGUNDA_2026 = { anio: 2026, numero: 2 };
const MANUAL = { tip: "M70001A", apellidos: "PINO VERDE", nombre: "OLGA" };
const SOLO_MANUAL = { tip: "M70002B", apellidos: "ROBLE ALTO", nombre: "PEDRO" };
const DEL_EXCEL = { tip: "M70003C", apellidos: "HAYA FINA", nombre: "RUTH" };

function fila(
  fecha: string,
  agente: { tip: string; apellidos: string; nombre: string },
  practica: string,
  empleo = "GC",
): FilaDeLibro {
  return [serieExcel(fecha), "NUS", empleo, agente.apellidos, agente.nombre, agente.tip, practica];
}

/** Un Excel de la 2ª Actividad 2026 que trae a un Agente manual y a otro que solo está en él. */
function libroDeLaActividad(): Buffer {
  return construirLibro({
    NUS: [
      ["2ª ACTIVIDAD 2026"],
      CABECERA_REGISTRO,
      // La misma Sesión que la manual, y otra que solo trae el Excel.
      fila("2026-10-01", MANUAL, "TIRO", "CABO"),
      fila("2026-10-08", MANUAL, "EXTENSIBLE", "CABO"),
      fila("2026-10-01", DEL_EXCEL, "TIRO"),
      fila("2026-10-02", DEL_EXCEL, "PATIO"),
    ],
  });
}

interface SesionDeFicha {
  fecha: string;
  practica: string;
  origen: string;
  unidad: { codigo: string };
}

describe("Agentes manuales y el Excel", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.convocatoria.deleteMany();
    await prisma.sesion.deleteMany();
    await prisma.sesionEliminada.deleteMany();
    await prisma.baja.deleteMany();
    await prisma.agenteBorrado.deleteMany();
    await prisma.agente.deleteMany();
    await prisma.equivalenciaTip.deleteMany();
    await prisma.tipDudosoRevisado.deleteMany();
    await prisma.importacion.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();

  async function darDeAlta(
    agente: { tip: string; apellidos: string; nombre: string },
    sesiones: { practica: string; fecha: string }[],
  ) {
    await request(servidor())
      .post("/api/v1/agentes-manuales")
      .send({ actividad: SEGUNDA_2026, ...agente, empleo: "GC", unidad: "NUS", sesiones })
      .expect(201);
  }

  async function darDeAltaLosManuales() {
    await darDeAlta(MANUAL, [
      { practica: "TIRO", fecha: "2026-10-01" },
      { practica: "PATIO", fecha: "2026-10-02" },
    ]);
    await darDeAlta(SOLO_MANUAL, [{ practica: "TIRO", fecha: "2026-10-05" }]);
  }

  async function subir(libro: Buffer) {
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, "jornadas.xlsx")
      .expect(201);
    return subida.body as { id: string; avisos: unknown[]; tipsDudosos: unknown[] };
  }

  async function importar(libro: Buffer) {
    const subida = await subir(libro);
    expect(subida.avisos).toEqual([]);
    expect(subida.tipsDudosos).toEqual([]);
    await request(servidor()).post(`/api/v1/importaciones/${subida.id}/confirmar`).expect(201);
  }

  async function exportar(): Promise<Buffer> {
    const respuesta = await request(servidor())
      .get("/api/v1/excel-completo.xlsx")
      .buffer(true)
      .parse((res, callback) => {
        const trozos: Buffer[] = [];
        res.on("data", (trozo: Buffer) => trozos.push(trozo));
        res.on("end", () => callback(null, Buffer.concat(trozos)));
      })
      .expect(200);
    return respuesta.body as Buffer;
  }

  async function ficha(tip: string) {
    return (await request(servidor()).get(`/api/v1/agentes/${tip}`).expect(200)).body as {
      apellidos: string;
      nombre: string;
      empleo: string;
      actividades: { sesiones: SesionDeFicha[] }[];
    };
  }

  async function sesionesDe(tip: string) {
    return (await ficha(tip)).actividades
      .flatMap((a) => a.sesiones)
      .map((s) => `${s.fecha} ${s.practica} ${s.origen}`)
      .sort();
  }

  it("importar un Excel de la misma Actividad suma sus Agentes y Sesiones a los manuales", async () => {
    await darDeAltaLosManuales();

    await importar(libroDeLaActividad());

    // La Sesión que está en ambos queda una sola: la manual.
    expect(await sesionesDe(MANUAL.tip)).toEqual([
      "2026-10-01 TIRO MANUAL",
      "2026-10-02 PATIO MANUAL",
      "2026-10-08 EXTENSIBLE EXCEL",
    ]);
    expect(await sesionesDe(SOLO_MANUAL.tip)).toEqual(["2026-10-05 TIRO MANUAL"]);
    expect(await sesionesDe(DEL_EXCEL.tip)).toEqual([
      "2026-10-01 TIRO EXCEL",
      "2026-10-02 PATIO EXCEL",
    ]);
    // El Excel actualiza los datos del Agente manual como los de cualquier Agente.
    expect(await ficha(MANUAL.tip)).toMatchObject({ empleo: "CABO" });

    const estado = await request(servidor())
      .get("/api/v1/actividades/2026/2/estado?porPagina=500")
      .expect(200);
    expect((estado.body.agentes as { tip: string }[]).map((a) => a.tip).sort()).toEqual([
      MANUAL.tip,
      SOLO_MANUAL.tip,
      DEL_EXCEL.tip,
    ]);
  });

  it("el Excel respeta los datos corregidos a mano del Agente manual", async () => {
    await darDeAltaLosManuales();
    await request(servidor())
      .patch(`/api/v1/agentes/${MANUAL.tip}`)
      .send({ empleo: "SARGENTO" })
      .expect(200);

    await importar(libroDeLaActividad());

    expect(await ficha(MANUAL.tip)).toMatchObject({ empleo: "SARGENTO" });
  });

  it("el Agente manual sale en el Excel completo, en el Registro de su Unidad", async () => {
    await darDeAltaLosManuales();

    const libro = XLSX.read(await exportar(), { type: "buffer" });

    const filas = XLSX.utils.sheet_to_json<unknown[]>(libro.Sheets.NUS!, { header: 1 });
    const tips = filas.map((f) => f[5]);
    expect(tips).toEqual(expect.arrayContaining([MANUAL.tip, SOLO_MANUAL.tip]));
  });

  it("el Excel completo con Agentes manuales vuelve a importarse sin avisos", async () => {
    await darDeAltaLosManuales();
    await importar(libroDeLaActividad());
    const antes = {
      manual: await sesionesDe(MANUAL.tip),
      soloManual: await sesionesDe(SOLO_MANUAL.tip),
      delExcel: await sesionesDe(DEL_EXCEL.tip),
    };

    await importar(await exportar());

    expect({
      manual: await sesionesDe(MANUAL.tip),
      soloManual: await sesionesDe(SOLO_MANUAL.tip),
      delExcel: await sesionesDe(DEL_EXCEL.tip),
    }).toEqual(antes);
  });

  it("eliminar la Actividad se lleva al Agente manual que solo estaba en ella", async () => {
    await darDeAltaLosManuales();
    await importar(libroDeLaActividad());

    const borrado = await request(servidor()).delete("/api/v1/actividades/2026/2").expect(200);

    expect(borrado.body).toMatchObject({ agentes: 3 });
    await request(servidor()).get(`/api/v1/agentes/${SOLO_MANUAL.tip}`).expect(404);
    await request(servidor()).get(`/api/v1/agentes/${MANUAL.tip}`).expect(404);
    expect(await prisma.sesion.count()).toBe(0);
  });
});
