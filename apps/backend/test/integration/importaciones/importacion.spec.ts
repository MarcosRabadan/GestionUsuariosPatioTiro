import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libros inventados: ningún dato es real.
function fila(
  fecha: string,
  unidad: string,
  tip: string,
  observaciones: string,
  { apellidos = "APELLIDO", nombre = "NOMBRE", empleo = "GC" } = {},
): FilaDeLibro {
  return [serieExcel(fecha), unidad, empleo, apellidos, nombre, tip, observaciones];
}

describe("importación del Excel y estado de la Actividad", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();

  async function importar(libro: Buffer, nombreFichero = "jornadas.xls") {
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, nombreFichero)
      .expect(201);
    const confirmada = await request(servidor())
      .post(`/api/v1/importaciones/${subida.body.id}/confirmar`)
      .expect(201);
    return { subida: subida.body, confirmada: confirmada.body };
  }

  it("sube un .xls, lo confirma y muestra el estado de la Actividad", async () => {
    const libro = construirLibro({
      "DICIEMBRE 26  2026": [["CUADRANTE DE DICIEMBRE"], CABECERA_REGISTRO],
      BUROCRATICO: [
        [null, "BUROCRATICO"],
        [null, ...CABECERA_REGISTRO],
        [null, ...fila("2026-10-05", "I.ARMAS", "B-11111-B", "TIRO", { empleo: "SGTO" })],
      ],
      NUS: [
        ["NUCLEO DE SERVICIOS"],
        ["MARIVENT"],
        CABECERA_REGISTRO,
        fila("2026-11-30", "NUS", "Z-58871-S", "TIRO", { apellidos: "GARCÍA PEÑA", nombre: "ANA" }),
        fila("2026-12-02", "NUS", "Z58871S", " patio ", {
          apellidos: "GARCÍA PEÑA",
          nombre: "ANA",
        }),
        [],
        CABECERA_REGISTRO,
        fila("2026-03-10", "NUS", "Z58871S", "TIRO"), // 1ª Actividad 2026
      ],
      CINOLOGICO: [
        CABECERA_REGISTRO,
        fila("2027-01-12", "CINO", "C22222C", "PATIO", { empleo: "CABO 1º" }),
        fila("2026-08-04", "CINOLO", "C22222C", "TIRO"), // agosto: sin Actividad
      ],
      UHEL: [],
    });

    const { subida, confirmada } = await importar(libro, "jornadas diciembre.xls");
    expect(subida).toMatchObject({
      nombreFichero: "jornadas diciembre.xls",
      sesiones: 5,
      agentes: 3,
      registrosDeUnidad: ["BUROCRATICO", "NUS", "CINOLOGICO", "UHEL"],
    });
    expect(confirmada).toMatchObject({ nombreFichero: "jornadas diciembre.xls", sesiones: 5 });

    const actividades = await request(servidor()).get("/api/v1/actividades").expect(200);
    expect(actividades.body).toEqual([
      { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" },
      { anio: 2026, numero: 1, nombre: "1ª Actividad 2026" },
    ]);

    const estado = await request(servidor()).get("/api/v1/actividades/2026/2/estado").expect(200);
    expect(estado.body.actividad).toEqual({ anio: 2026, numero: 2, nombre: "2ª Actividad 2026" });
    expect(estado.body.agentes).toEqual([
      {
        tip: "C22222C",
        apellidos: "APELLIDO",
        nombre: "NOMBRE",
        empleo: "CABO 1º",
        unidad: { codigo: "CINOLOGICO", nombre: "CINOLÓGICO", burocratica: false },
        tiro: null,
        patio: "2027-01-12",
        extensible: null,
        faltan: ["TIRO"],
        cumple: false,
        deBaja: false,
        convocatorias: [],
        convocadoAExtensible: [],
      },
      {
        tip: "B11111B",
        apellidos: "APELLIDO",
        nombre: "NOMBRE",
        empleo: "SGTO",
        unidad: { codigo: "I.ARMAS", nombre: "I.ARMAS", burocratica: true },
        tiro: "2026-10-05",
        patio: null,
        extensible: null,
        faltan: [],
        cumple: true,
        deBaja: false,
        convocatorias: [],
        convocadoAExtensible: [],
      },
      {
        tip: "Z58871S",
        apellidos: "GARCÍA PEÑA",
        nombre: "ANA",
        empleo: "GC",
        unidad: { codigo: "NUS", nombre: "NUS", burocratica: false },
        tiro: "2026-11-30",
        patio: "2026-12-02",
        extensible: null,
        faltan: [],
        cumple: true,
        deBaja: false,
        convocatorias: [],
        convocadoAExtensible: [],
      },
    ]);

    const primera = await request(servidor()).get("/api/v1/actividades/2026/1/estado").expect(200);
    expect(primera.body.agentes.map((a: { tip: string }) => a.tip)).toEqual(["Z58871S"]);
  });

  it("una segunda importación sustituye todas las Sesiones de la primera", async () => {
    await importar(
      construirLibro({
        NUS: [CABECERA_REGISTRO, fila("2026-10-01", "NUS", "N1", "TIRO")],
        SSM: [CABECERA_REGISTRO, fila("2026-10-02", "SSM", "S1", "PATIO")],
      }),
    );
    await importar(
      construirLibro(
        {
          NUS: [
            CABECERA_REGISTRO,
            fila("2026-10-01", "NUS", "N1", "TIRO"),
            fila("2026-10-08", "NUS", "N1", "PATIO"),
          ],
        },
        "xlsx",
      ),
      "segunda.xlsx",
    );

    const estado = await request(servidor()).get("/api/v1/actividades/2026/2/estado").expect(200);
    expect(estado.body.agentes).toEqual([
      expect.objectContaining({ tip: "N1", tiro: "2026-10-01", patio: "2026-10-08" }),
    ]);
    const actividades = await request(servidor()).get("/api/v1/actividades").expect(200);
    expect(actividades.body).toEqual([{ anio: 2026, numero: 2, nombre: "2ª Actividad 2026" }]);
  });

  it("una subida nueva descarta la importación pendiente anterior", async () => {
    const libro = construirLibro({
      NUS: [CABECERA_REGISTRO, fila("2026-10-01", "NUS", "N1", "TIRO")],
    });
    const primera = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, "a.xls")
      .expect(201);
    await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, "b.xls")
      .expect(201);

    await request(servidor())
      .post(`/api/v1/importaciones/${primera.body.id}/confirmar`)
      .expect(404);
  });

  it("rechaza un fichero sin Registros de Unidad", async () => {
    const libro = construirLibro({ "DICIEMBRE 26  2026": [["CUADRANTE"]] });
    await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, "x.xls")
      .expect(400);
  });

  it("rechaza la subida sin fichero", async () => {
    await request(servidor()).post("/api/v1/importaciones").expect(400);
  });

  it("rechaza una Actividad que no existe", async () => {
    await request(servidor()).get("/api/v1/actividades/2026/3/estado").expect(400);
  });
});
