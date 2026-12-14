import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libro inventado: ningún dato es real.
function fila(fecha: string, unidad: string, tip: string, observaciones: string): FilaDeLibro {
  return [serieExcel(fecha), unidad, "CABO 1º", "GARCÍA PEÑA", "ANA", tip, observaciones];
}

/** Una Sesión de la ficha que viene del Excel. */
function sesion(fecha: string, practica: string, unidad: object) {
  return { id: expect.any(Number), fecha, practica, unidad, origen: "EXCEL" };
}

describe("ficha de Agente", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
    const libro = construirLibro({
      NUS: [
        CABECERA_REGISTRO,
        fila("2026-03-10", "NUS", "Z-58871-S", "TIRO"), // 1ª Actividad 2026
        fila("2026-10-05", "NUS", "Z58871S", "TIRO"),
      ],
      CINOLOGICO: [
        CABECERA_REGISTRO,
        fila("2026-11-20", "CINO", "Z58871S", "PATIO"),
        fila("2026-04-02", "CINOLO", "Z58871S", "PATIO"),
      ],
    });
    const subida = await request(app.getHttpServer())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, "ficha.xls")
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/importaciones/${subida.body.id}/confirmar`)
      .expect(201);
  });

  afterAll(async () => {
    await app.close();
  });

  it("muestra cada Sesión con su Unidad, agrupadas por Actividad, y la Unidad actual", async () => {
    const ficha = await request(app.getHttpServer()).get("/api/v1/agentes/Z58871S").expect(200);

    const nus = { codigo: "NUS", nombre: "NUS", burocratica: false };
    const cino = { codigo: "CINOLOGICO", nombre: "CINOLÓGICO", burocratica: false };
    expect(ficha.body).toEqual({
      tip: "Z58871S",
      apellidos: "GARCÍA PEÑA",
      nombre: "ANA",
      empleo: "CABO 1º",
      unidad: cino,
      sesionesEliminadas: [],
      convocadoAExtensible: [],
      datosEditados: [],
      actividades: [
        {
          actividad: { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" },
          sesiones: [sesion("2026-10-05", "TIRO", nus), sesion("2026-11-20", "PATIO", cino)],
        },
        {
          actividad: { anio: 2026, numero: 1, nombre: "1ª Actividad 2026" },
          sesiones: [sesion("2026-03-10", "TIRO", nus), sesion("2026-04-02", "PATIO", cino)],
        },
      ],
    });
  });

  it("acepta el TIP sin normalizar", async () => {
    const ficha = await request(app.getHttpServer()).get("/api/v1/agentes/z-58871-s").expect(200);
    expect(ficha.body.tip).toBe("Z58871S");
  });

  it("responde 404 si el TIP no existe", async () => {
    await request(app.getHttpServer()).get("/api/v1/agentes/X00000X").expect(404);
  });
});
