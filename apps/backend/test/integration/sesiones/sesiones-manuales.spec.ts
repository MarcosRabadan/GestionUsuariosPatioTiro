import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libros inventados: ningún dato es real.
function fila(fecha: string, tip: string, observaciones: string): FilaDeLibro {
  return [serieExcel(fecha), "NUS", "GC", "GARCÍA PEÑA", "ANA", tip, observaciones];
}

const TIRO = fila("2026-10-01", "Z58871S", "TIRO");
const PATIO = fila("2026-10-02", "Z58871S", "PATIO");
const LIBRO = construirLibro({ NUS: [CABECERA_REGISTRO, TIRO, PATIO] });
const SOLO_TIRO = construirLibro({ NUS: [CABECERA_REGISTRO, TIRO] });

interface SesionDeFicha {
  id: number;
  fecha: string;
  practica: string;
  origen: string;
  unidad: { codigo: string };
}

interface Ficha {
  actividades: { sesiones: SesionDeFicha[] }[];
  sesionesEliminadas: { id: number; fecha: string; practica: string; unidad: { codigo: string } }[];
}

describe("Sesiones manuales: eliminar, recuperar, añadir y modificar", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.sesion.deleteMany();
    await prisma.sesionEliminada.deleteMany();
    await prisma.agente.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();

  async function subir(libro: Buffer) {
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, "jornadas.xls")
      .expect(201);
    return subida.body;
  }

  async function importar(libro: Buffer) {
    const { id } = await subir(libro);
    await request(servidor()).post(`/api/v1/importaciones/${id}/confirmar`).expect(201);
  }

  async function ficha(): Promise<Ficha> {
    const respuesta = await request(servidor()).get("/api/v1/agentes/Z58871S").expect(200);
    return respuesta.body;
  }

  async function sesiones(): Promise<SesionDeFicha[]> {
    return (await ficha()).actividades.flatMap((a) => a.sesiones);
  }

  const resumen = (s: SesionDeFicha[]) =>
    s.map((x) => `${x.fecha} ${x.practica} ${x.unidad.codigo} ${x.origen}`).sort();

  async function sesion(fecha: string, practica: string): Promise<SesionDeFicha> {
    const encontrada = (await sesiones()).find((s) => s.fecha === fecha && s.practica === practica);
    if (!encontrada) throw new Error(`No hay Sesión ${practica} el ${fecha}`);
    return encontrada;
  }

  it("una Sesión eliminada no vuelve al reimportar y una recuperada sí", async () => {
    await importar(LIBRO);
    const tiro = await sesion("2026-10-01", "TIRO");

    await request(servidor()).delete(`/api/v1/agentes/Z58871S/sesiones/${tiro.id}`).expect(204);

    expect(resumen(await sesiones())).toEqual(["2026-10-02 PATIO NUS EXCEL"]);
    const { sesionesEliminadas } = await ficha();
    expect(sesionesEliminadas).toEqual([
      expect.objectContaining({ fecha: "2026-10-01", practica: "TIRO", unidad: expect.anything() }),
    ]);

    // El Excel la sigue trayendo: se ignora y no cuenta como añadida.
    const subida = await subir(LIBRO);
    expect(subida.ignoradas).toEqual({ agentesBorrados: 0, sesionesEliminadas: 1 });
    expect(subida.cambios).toMatchObject({ anadidas: 0, desaparecen: 0, seMantienen: 1 });
    await request(servidor()).post(`/api/v1/importaciones/${subida.id}/confirmar`).expect(201);
    expect(resumen(await sesiones())).toEqual(["2026-10-02 PATIO NUS EXCEL"]);

    // Recuperarla la devuelve al momento, y la importación ya no la filtra.
    await request(servidor())
      .post(`/api/v1/agentes/Z58871S/sesiones-eliminadas/${sesionesEliminadas[0]!.id}/recuperar`)
      .expect(204);
    expect((await ficha()).sesionesEliminadas).toEqual([]);
    expect(resumen(await sesiones())).toEqual([
      "2026-10-01 TIRO NUS EXCEL",
      "2026-10-02 PATIO NUS EXCEL",
    ]);

    await importar(LIBRO);
    expect(resumen(await sesiones())).toEqual([
      "2026-10-01 TIRO NUS EXCEL",
      "2026-10-02 PATIO NUS EXCEL",
    ]);
  });

  it("el estado de la Actividad se recalcula al eliminar", async () => {
    await importar(LIBRO);
    const estado = async () =>
      (await request(servidor()).get("/api/v1/actividades/2026/2/estado").expect(200)).body
        .agentes[0];
    expect((await estado()).cumple).toBe(true);

    const patio = await sesion("2026-10-02", "PATIO");
    await request(servidor()).delete(`/api/v1/agentes/Z58871S/sesiones/${patio.id}`).expect(204);
    expect(await estado()).toMatchObject({ cumple: false, faltan: ["PATIO"] });
  });

  it("una Sesión manual sobrevive a la importación y no se duplica", async () => {
    await importar(SOLO_TIRO);

    const anadida = await request(servidor())
      .post("/api/v1/agentes/Z58871S/sesiones")
      .send({ practica: "PATIO", fecha: "2026-10-02", unidad: "SSM" })
      .expect(201);
    expect(anadida.body).toMatchObject({
      fecha: "2026-10-02",
      practica: "PATIO",
      origen: "MANUAL",
    });

    // Un Excel que no la trae no la toca.
    await importar(SOLO_TIRO);
    expect(resumen(await sesiones())).toEqual([
      "2026-10-01 TIRO NUS EXCEL",
      "2026-10-02 PATIO SSM MANUAL",
    ]);

    // Un Excel que trae la misma deja una sola, que se mantiene.
    const subida = await subir(LIBRO);
    expect(subida.cambios).toMatchObject({ anadidas: 0, desaparecen: 0, seMantienen: 2 });
    await request(servidor()).post(`/api/v1/importaciones/${subida.id}/confirmar`).expect(201);
    expect(resumen(await sesiones())).toEqual([
      "2026-10-01 TIRO NUS EXCEL",
      "2026-10-02 PATIO SSM MANUAL",
    ]);
  });

  it("no añade una Sesión que el Agente ya tiene, ni a un Agente que no existe", async () => {
    await importar(LIBRO);
    await request(servidor())
      .post("/api/v1/agentes/Z58871S/sesiones")
      .send({ practica: "TIRO", fecha: "2026-10-01", unidad: "NUS" })
      .expect(409);
    await request(servidor())
      .post("/api/v1/agentes/X00000X/sesiones")
      .send({ practica: "TIRO", fecha: "2026-10-01", unidad: "NUS" })
      .expect(404);
    await request(servidor())
      .post("/api/v1/agentes/Z58871S/sesiones")
      .send({ practica: "TIRO", fecha: "2026-10-09", unidad: "NO EXISTE" })
      .expect(400);
  });

  it("modificar una Sesión del Excel la elimina y añade la corregida como manual", async () => {
    await importar(LIBRO);
    const patio = await sesion("2026-10-02", "PATIO");

    const modificada = await request(servidor())
      .put(`/api/v1/agentes/Z58871S/sesiones/${patio.id}`)
      .send({ practica: "PATIO", fecha: "2026-10-09", unidad: "NUS" })
      .expect(200);
    expect(modificada.body).toMatchObject({ fecha: "2026-10-09", origen: "MANUAL" });

    expect(resumen(await sesiones())).toEqual([
      "2026-10-01 TIRO NUS EXCEL",
      "2026-10-09 PATIO NUS MANUAL",
    ]);
    expect((await ficha()).sesionesEliminadas).toEqual([
      expect.objectContaining({ fecha: "2026-10-02", practica: "PATIO" }),
    ]);

    // La original no vuelve al reimportar.
    await importar(LIBRO);
    expect(resumen(await sesiones())).toEqual([
      "2026-10-01 TIRO NUS EXCEL",
      "2026-10-09 PATIO NUS MANUAL",
    ]);
  });

  it("modificar una Sesión manual la cambia sin más", async () => {
    await importar(SOLO_TIRO);
    const anadida = await request(servidor())
      .post("/api/v1/agentes/Z58871S/sesiones")
      .send({ practica: "PATIO", fecha: "2026-10-02", unidad: "NUS" })
      .expect(201);

    await request(servidor())
      .put(`/api/v1/agentes/Z58871S/sesiones/${anadida.body.id}`)
      .send({ practica: "EXTENSIBLE", fecha: "2026-10-16", unidad: "SSM" })
      .expect(200);

    expect(resumen(await sesiones())).toEqual([
      "2026-10-01 TIRO NUS EXCEL",
      "2026-10-16 EXTENSIBLE SSM MANUAL",
    ]);
    expect((await ficha()).sesionesEliminadas).toEqual([]);
  });

  it("rechaza una fecha de agosto al añadir y al modificar, con un mensaje claro", async () => {
    await importar(LIBRO);
    const anadir = await request(servidor())
      .post("/api/v1/agentes/Z58871S/sesiones")
      .send({ practica: "TIRO", fecha: "2026-08-10", unidad: "NUS" })
      .expect(400);
    expect(anadir.body.message).toMatch(/10\/08\/2026.*julio y agosto no hay Actividad/);

    const tiro = await sesion("2026-10-01", "TIRO");
    const modificar = await request(servidor())
      .put(`/api/v1/agentes/Z58871S/sesiones/${tiro.id}`)
      .send({ practica: "TIRO", fecha: "2026-08-10", unidad: "NUS" })
      .expect(400);
    expect(modificar.body.message).toMatch(/julio y agosto no hay Actividad/);

    // No se ha tocado nada.
    expect(resumen(await sesiones())).toEqual([
      "2026-10-01 TIRO NUS EXCEL",
      "2026-10-02 PATIO NUS EXCEL",
    ]);
    expect((await ficha()).sesionesEliminadas).toEqual([]);
  });
});
