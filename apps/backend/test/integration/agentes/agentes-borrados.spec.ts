import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libros inventados: ningún dato es real.
function fila(fecha: string, tip: string, observaciones: string, apellidos = "GARCÍA PEÑA") {
  return [serieExcel(fecha), "NUS", "GC", apellidos, "ANA", tip, observaciones] as FilaDeLibro;
}

const BORRADA = "Z58871S";
const OTRA = "C22222C";

/** Cuadrante de octubre de 2026 con una convocatoria de cada Agente. */
const CUADRANTE: FilaDeLibro[] = [
  ["ANEXO II-OCTUBRE 2026"],
  ["PERSONAL ASISTENTE JORNADAS PATIO/TIRO  2ª ACTIVIDAD 2026"],
  CABECERA_REGISTRO,
  [serieExcel("2026-10-20"), "NUS", "GC", "GARCÍA PEÑA", "ANA", BORRADA, "PATIO"],
  [serieExcel("2026-10-20"), "NUS", "GC", "LÓPEZ", "LUIS", OTRA, "PATIO"],
];

function libro(...sesionesDeBorrada: FilaDeLibro[]): Buffer {
  return construirLibro({
    "OCTUBRE 26": CUADRANTE,
    NUS: [
      CABECERA_REGISTRO,
      ...sesionesDeBorrada,
      fila("2026-10-01", OTRA, "TIRO", "LÓPEZ"),
      fila("2026-10-02", OTRA, "PATIO", "LÓPEZ"),
    ],
  });
}

const TIRO = fila("2026-10-01", BORRADA, "TIRO");
const PATIO = fila("2026-10-02", BORRADA, "PATIO");
const PATIO_NOVIEMBRE = fila("2026-11-03", BORRADA, "PATIO");

interface AgenteDeLista {
  tip: string;
}

describe("Agentes borrados: borrar y recuperar", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.sesion.deleteMany();
    await prisma.sesionEliminada.deleteMany();
    await prisma.agenteBorrado.deleteMany();
    await prisma.convocatoria.deleteMany();
    await prisma.agente.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();

  async function subir(contenido: Buffer) {
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", contenido, "jornadas.xls")
      .expect(201);
    return subida.body;
  }

  async function importar(contenido: Buffer) {
    const { id } = await subir(contenido);
    await request(servidor()).post(`/api/v1/importaciones/${id}/confirmar`).expect(201);
  }

  async function tipsEnLaActividad(): Promise<string[]> {
    const respuesta = await request(servidor())
      .get("/api/v1/actividades/2026/2/estado")
      .expect(200);
    const agentes: AgenteDeLista[] = respuesta.body.agentes;
    return agentes.map((a) => a.tip).sort();
  }

  async function sesionesDeFicha(tip: string): Promise<string[]> {
    const ficha = await request(servidor()).get(`/api/v1/agentes/${tip}`).expect(200);
    return (
      ficha.body.actividades as {
        sesiones: { fecha: string; practica: string; origen: string }[];
      }[]
    )
      .flatMap((a) => a.sesiones)
      .map((s) => `${s.fecha} ${s.practica} ${s.origen}`)
      .sort();
  }

  const borrar = (tip: string) => request(servidor()).delete(`/api/v1/agentes/${tip}`);
  const recuperar = (tip: string) =>
    request(servidor()).post(`/api/v1/agentes-borrados/${tip}/recuperar`);

  it("un Agente borrado desaparece con sus Sesiones y Convocatorias y sale en la lista de borrados", async () => {
    await importar(libro(TIRO, PATIO));

    await borrar("z-58871-s").expect(204);

    await request(servidor()).get(`/api/v1/agentes/${BORRADA}`).expect(404);
    expect(await tipsEnLaActividad()).toEqual([OTRA]);
    expect(await prisma.convocatoria.count({ where: { tip: BORRADA } })).toBe(0);

    const lista = await request(servidor()).get("/api/v1/agentes-borrados").expect(200);
    expect(lista.body).toEqual([
      expect.objectContaining({
        tip: BORRADA,
        apellidos: "GARCÍA PEÑA",
        nombre: "ANA",
        empleo: "GC",
        sesiones: 2,
      }),
    ]);
  });

  it("borrar un Agente que no existe responde 404", async () => {
    await borrar("X00000X").expect(404);
  });

  it("un Agente borrado no vuelve al reimportar, y el resumen cuenta sus filas ignoradas", async () => {
    await importar(libro(TIRO, PATIO));
    await borrar(BORRADA).expect(204);

    const subida = await subir(libro(TIRO, PATIO, PATIO_NOVIEMBRE));
    expect(subida.ignoradas).toEqual({ agentesBorrados: 3, sesionesEliminadas: 0 });
    expect(subida.cambios).toMatchObject({ anadidas: 0, desaparecen: 0 });
    await request(servidor()).post(`/api/v1/importaciones/${subida.id}/confirmar`).expect(201);

    await request(servidor()).get(`/api/v1/agentes/${BORRADA}`).expect(404);
    expect(await tipsEnLaActividad()).toEqual([OTRA]);
    expect(await prisma.convocatoria.count({ where: { tip: BORRADA } })).toBe(0);
  });

  it("al recuperarlo vuelve con sus Sesiones y Convocatorias del último Excel importado", async () => {
    await importar(libro(TIRO, PATIO));
    await borrar(BORRADA).expect(204);
    await importar(libro(TIRO, PATIO_NOVIEMBRE));

    await recuperar(BORRADA).expect(204);

    expect(await sesionesDeFicha(BORRADA)).toEqual([
      "2026-10-01 TIRO EXCEL",
      "2026-11-03 PATIO EXCEL",
    ]);
    expect(await tipsEnLaActividad()).toEqual([OTRA, BORRADA].sort());
    expect(await prisma.convocatoria.count({ where: { tip: BORRADA } })).toBe(1);
    const lista = await request(servidor()).get("/api/v1/agentes-borrados").expect(200);
    expect(lista.body).toEqual([]);

    // Ya no está borrado: la importación siguiente lo vuelve a meter con normalidad.
    const subida = await subir(libro(TIRO, PATIO_NOVIEMBRE));
    expect(subida.ignoradas.agentesBorrados).toBe(0);
    expect(subida.cambios).toMatchObject({ anadidas: 0, desaparecen: 0 });
  });

  it("al recuperarlo respeta sus Sesiones eliminadas y le devuelve sus Sesiones manuales", async () => {
    await importar(libro(TIRO, PATIO));
    const ficha = await request(servidor()).get(`/api/v1/agentes/${BORRADA}`).expect(200);
    const patio = (ficha.body.actividades as { sesiones: { id: number; practica: string }[] }[])
      .flatMap((a) => a.sesiones)
      .find((s) => s.practica === "PATIO")!;
    await request(servidor()).delete(`/api/v1/agentes/${BORRADA}/sesiones/${patio.id}`).expect(204);
    await request(servidor())
      .post(`/api/v1/agentes/${BORRADA}/sesiones`)
      .send({ fecha: "2026-11-06", practica: "EXTENSIBLE", unidad: "NUS" })
      .expect(201);

    await borrar(BORRADA).expect(204);
    await recuperar(BORRADA).expect(204);

    expect(await sesionesDeFicha(BORRADA)).toEqual([
      "2026-10-01 TIRO EXCEL",
      "2026-11-06 EXTENSIBLE MANUAL",
    ]);
    const recuperado = await request(servidor()).get(`/api/v1/agentes/${BORRADA}`).expect(200);
    expect(recuperado.body.sesionesEliminadas).toHaveLength(1);
  });

  it("recuperar un Agente que no está borrado responde 404", async () => {
    await recuperar("X00000X").expect(404);
  });
});
