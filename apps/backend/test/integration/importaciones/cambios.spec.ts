import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libros inventados: ningún dato es real.
function fila(
  fecha: string,
  tip: string,
  observaciones: string,
  apellidos = "APELLIDO",
  anulado = "",
): FilaDeLibro {
  return [serieExcel(fecha), "NUS", "GC", apellidos, "NOMBRE", tip, observaciones, anulado];
}

const PRIMER_LIBRO = construirLibro({
  NUS: [
    CABECERA_REGISTRO,
    fila("2026-10-01", "N1", "TIRO", "GARCÍA"),
    fila("2026-10-02", "N1", "PATIO", "GARCÍA"),
    fila("2026-10-01", "N2", "TIRO", "LÓPEZ"),
  ],
});

describe("resumen de cambios, cancelar y última importación", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.sesion.deleteMany();
    await prisma.agente.deleteMany();
    await prisma.importacion.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();

  async function subir(libro: Buffer, nombreFichero = "jornadas.xls") {
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, nombreFichero)
      .expect(201);
    return subida.body;
  }

  async function importar(libro: Buffer, nombreFichero = "jornadas.xls") {
    const { id } = await subir(libro, nombreFichero);
    await request(servidor()).post(`/api/v1/importaciones/${id}/confirmar`).expect(201);
  }

  it("sin nada guardado, todas las Sesiones se añaden", async () => {
    const subida = await subir(PRIMER_LIBRO);
    expect(subida.cambios).toEqual({
      anadidas: 3,
      desaparecen: 0,
      seMantienen: 0,
      sesionesQueDesaparecen: [],
    });
  });

  it("compara con lo guardado sin guardar nada; una Sesión anulada desaparece", async () => {
    await importar(PRIMER_LIBRO);

    const subida = await subir(
      construirLibro({
        NUS: [
          CABECERA_REGISTRO,
          fila("2026-10-01", "N1", "TIRO", "GARCÍA"),
          fila("2026-10-02", "N1", "PATIO", "GARCÍA", "ANULADO"),
          fila("2026-10-01", "N2", "TIRO", "LÓPEZ"),
          fila("2026-10-08", "N2", "PATIO", "LÓPEZ"),
          fila("2026-10-09", "N3", "TIRO", "MARTÍN"),
        ],
      }),
    );
    expect(subida.cambios).toEqual({
      anadidas: 2,
      desaparecen: 1,
      seMantienen: 2,
      sesionesQueDesaparecen: [
        {
          tip: "N1",
          apellidos: "GARCÍA",
          nombre: "NOMBRE",
          fecha: "2026-10-02",
          practica: "PATIO",
        },
      ],
    });

    // Nada se ha guardado todavía.
    expect(await prisma.sesion.count()).toBe(3);
  });

  it("cancelar descarta la importación pendiente y no cambia nada", async () => {
    await importar(PRIMER_LIBRO, "primero.xls");
    const { id } = await subir(
      construirLibro({ NUS: [CABECERA_REGISTRO, fila("2026-10-05", "N9", "TIRO")] }),
    );

    await request(servidor()).delete(`/api/v1/importaciones/${id}`).expect(204);
    await request(servidor()).post(`/api/v1/importaciones/${id}/confirmar`).expect(404);
    await request(servidor()).delete(`/api/v1/importaciones/${id}`).expect(404);

    expect(await prisma.sesion.count()).toBe(3);
    const ultima = await request(servidor()).get("/api/v1/importaciones/ultima").expect(200);
    expect(ultima.body.importacion.nombreFichero).toBe("primero.xls");
  });

  it("cancelar una importación que ya no es la pendiente no descarta la nueva", async () => {
    const primera = await subir(PRIMER_LIBRO, "a.xls");
    const segunda = await subir(PRIMER_LIBRO, "b.xls");

    await request(servidor()).delete(`/api/v1/importaciones/${primera.id}`).expect(404);
    await request(servidor()).post(`/api/v1/importaciones/${segunda.id}/confirmar`).expect(201);
  });

  it("da la fecha y el nombre de la última importación confirmada", async () => {
    const vacia = await request(servidor()).get("/api/v1/importaciones/ultima").expect(200);
    expect(vacia.body).toEqual({ importacion: null });

    await importar(PRIMER_LIBRO, "octubre.xls");
    await importar(PRIMER_LIBRO, "noviembre ñ.xlsx");
    // Una subida sin confirmar no cuenta.
    await subir(PRIMER_LIBRO, "sin confirmar.xls");

    const ultima = await request(servidor()).get("/api/v1/importaciones/ultima").expect(200);
    expect(ultima.body).toEqual({
      importacion: {
        fecha: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        nombreFichero: "noviembre ñ.xlsx",
        sesiones: 3,
      },
    });
  });
});
