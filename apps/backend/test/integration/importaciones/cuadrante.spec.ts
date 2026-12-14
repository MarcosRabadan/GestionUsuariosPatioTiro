import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libros inventados: ningún dato es real.
const serie = serieExcel;
const SUBTITULO = "PERSONAL ASISTENTE JORNADAS PATIO/TIRO  2ª ACTIVIDAD 2026";
const CABECERA_UNIDADES: FilaDeLibro = [null, "CODIGO", "CATALOGO", "PRESENTES"];

function registro(
  fecha: string,
  unidad: string,
  tip: string,
  practica: string,
  apellidos = "APELLIDO",
): FilaDeLibro {
  return [serie(fecha), unidad, "GC", apellidos, "NOMBRE", tip, practica];
}

/** Fila del Cuadrante; sin TIP es una plaza libre. */
function convocado(
  serieDeCelda: number,
  unidad: string,
  practica: string,
  agente?: { apellidos: string; tip: string },
): FilaDeLibro {
  return agente
    ? [serieDeCelda, unidad, "GC", agente.apellidos, "NOMBRE", agente.tip, practica]
    : [serieDeCelda, unidad, null, null, null, null, practica];
}

const GARCIA = { apellidos: "GARCÍA", tip: "Z-11111-A" };
const LOPEZ = { apellidos: "LÓPEZ", tip: "C22222C" };
const NUEVO = { apellidos: "NUEVO", tip: "X99999X" };

/** Registros de Unidad de la 2ª Actividad 2026. */
const REGISTROS = {
  NUS: [
    CABECERA_REGISTRO,
    registro("2026-10-05", "NUS", GARCIA.tip, "TIRO", GARCIA.apellidos), // le falta patio
    registro("2026-10-09", "NUS", GARCIA.tip, "EXTENSIBLE", GARCIA.apellidos),
    registro("2026-10-05", "NUS", "N2", "TIRO", "MARTÍN"),
    registro("2026-10-06", "NUS", "N2", "PATIO", "MARTÍN"),
  ],
  CINOLOGICO: [
    CABECERA_REGISTRO,
    registro("2026-10-05", "CINO", LOPEZ.tip, "TIRO", LOPEZ.apellidos),
    registro("2026-10-06", "CINO", LOPEZ.tip, "PATIO", LOPEZ.apellidos),
  ],
};

/** Cuadrante de enero de 2027 cuyas celdas, por error, son de enero de 2026. */
function cuadranteDeEnero({ catalogoNus = 94, presentesNus = 76 } = {}): FilaDeLibro[] {
  return [
    ["ANEXO II-ENERO 2027"],
    [SUBTITULO],
    ["PATIO DIAS: 11-13 /TIRO DIAS:12-14 ENERO"],
    CABECERA_REGISTRO,
    convocado(serie("2025-12-30"), "NUS", "TIRO", NUEVO), // diciembre: el mes anterior
    [],
    convocado(serie("2026-01-11"), "NUS", "PATIO", GARCIA),
    convocado(serie("2026-01-11"), "NUS", "PATIO"),
    [],
    convocado(serie("2026-01-12"), "CINO", "TIRO", LOPEZ),
    [serie("2026-01-12")],
    [],
    CABECERA_UNIDADES,
    ["NUS", 5082, catalogoNus, presentesNus],
    ["AUTOMOVILISO", 100315, 7, 7],
    ["TOTAL", null, null, 159],
  ];
}

interface AgenteRespuesta {
  tip: string;
  tiro: string | null;
  patio: string | null;
  extensible: string | null;
  faltan: string[];
  convocatorias: { fecha: string; practica: string }[];
}

describe("importación del Cuadrante", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();

  async function importar(libro: Buffer) {
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, "jornadas.xls")
      .expect(201);
    await request(servidor()).post(`/api/v1/importaciones/${subida.body.id}/confirmar`).expect(201);
    return subida.body;
  }

  async function estado() {
    const respuesta = await request(servidor())
      .get("/api/v1/actividades/2026/2/estado")
      .expect(200);
    return respuesta.body as {
      agentes: AgenteRespuesta[];
      totales: {
        unidad: { codigo: string };
        cumplen: number;
        presentes: number | null;
        catalogo: number | null;
      }[];
    };
  }

  const porTip = (agentes: AgenteRespuesta[], tip: string) => agentes.find((a) => a.tip === tip);

  describe("Cuadrante titulado en 2027 con fechas de 2026", () => {
    let subida: {
      cuadrante: string | null;
      mesCuadrante: { mes: number; anio: number } | null;
      convocatorias: number;
      plazasLibres: number;
      sesiones: number;
      avisos: { pestana: string; fila: number; motivo: string }[];
    };

    beforeAll(async () => {
      subida = await importar(
        construirLibro({ "ENERO 27  2027": cuadranteDeEnero(), ...REGISTROS }),
      );
    });

    it("lee las Convocatorias y las plazas libres, y avisa de que el año es el del título", () => {
      expect(subida).toMatchObject({
        cuadrante: "ENERO 27  2027",
        mesCuadrante: { mes: 1, anio: 2027 },
        convocatorias: 3,
        plazasLibres: 1,
        sesiones: 6,
      });
      expect(subida.avisos).toEqual([
        {
          pestana: "ENERO 27  2027",
          fila: 5,
          motivo: expect.stringMatching(/2025.*ENERO 2027/),
        },
      ]);
    });

    it("una Convocatoria no cuenta como Sesión hecha", async () => {
      const { agentes } = await estado();
      expect(porTip(agentes, "Z11111A")).toMatchObject({ patio: null, faltan: ["PATIO"] });
      // Convocado sin ninguna Sesión: no aparece.
      expect(porTip(agentes, "X99999X")).toBeUndefined();
    });

    it("marca la Convocatoria de una Práctica que le falta, con el día de la celda y el año del título", async () => {
      const { agentes } = await estado();
      expect(porTip(agentes, "Z11111A")?.convocatorias).toEqual([
        { fecha: "2027-01-11", practica: "PATIO" },
      ]);
      // Convocado a tiro, pero ya lo tiene: no se marca.
      expect(porTip(agentes, "C22222C")?.convocatorias).toEqual([]);
    });

    it("da la fecha del Extensible, sin que cuente para cumplir", async () => {
      const { agentes } = await estado();
      expect(porTip(agentes, "Z11111A")).toMatchObject({
        extensible: "2026-10-09",
        faltan: ["PATIO"],
      });
      expect(porTip(agentes, "N2")).toMatchObject({ extensible: null, faltan: [] });
    });

    it("da por Unidad los Agentes que cumplen frente a sus Presentes y su Catálogo", async () => {
      const { totales } = await estado();
      expect(totales).toEqual([
        {
          unidad: expect.objectContaining({ codigo: "AUTOMOVILISMO" }),
          cumplen: 0,
          presentes: 7,
          catalogo: 7,
        },
        {
          unidad: expect.objectContaining({ codigo: "CINOLOGICO" }),
          cumplen: 1,
          presentes: null,
          catalogo: null,
        },
        {
          unidad: expect.objectContaining({ codigo: "NUS" }),
          cumplen: 1,
          presentes: 76,
          catalogo: 94,
        },
      ]);
    });
  });

  it("cada importación sustituye las Convocatorias y actualiza Catálogo y Presentes", async () => {
    await importar(construirLibro({ "ENERO 27  2027": cuadranteDeEnero(), ...REGISTROS }));
    const cuadrante = cuadranteDeEnero({ catalogoNus: 100, presentesNus: 80 }).filter(
      (fila) => fila[5] !== GARCIA.tip,
    );
    await importar(construirLibro({ "ENERO 27  2027": cuadrante, ...REGISTROS }));

    const { agentes, totales } = await estado();
    expect(porTip(agentes, "Z11111A")?.convocatorias).toEqual([]);
    expect(totales.find((t) => t.unidad.codigo === "NUS")).toMatchObject({
      presentes: 80,
      catalogo: 100,
    });
  });

  it("reconoce el Cuadrante se llame como se llame su pestaña", async () => {
    const subida = await importar(
      construirLibro({ "HOJA NUEVA": cuadranteDeEnero(), ...REGISTROS }),
    );
    expect(subida).toMatchObject({ cuadrante: "HOJA NUEVA", convocatorias: 3, plazasLibres: 1 });
  });

  it("con un título sin año, usa el mes y el año del nombre de la pestaña y avisa", async () => {
    const subida = await importar(
      construirLibro({
        "DICIEMBRE 26  2026": [
          ["ANEXO II-OCTUBRE"],
          [SUBTITULO],
          CABECERA_REGISTRO,
          convocado(serie("2026-11-30"), "NUS", "PATIO", GARCIA), // el mes anterior
          convocado(serie("2026-12-02"), "NUS", "PATIO", GARCIA),
        ],
        ...REGISTROS,
      }),
    );
    expect(subida.avisos).toEqual([
      {
        pestana: "DICIEMBRE 26  2026",
        fila: 1,
        motivo: expect.stringMatching(/DICIEMBRE 2026/),
      },
    ]);
    const { agentes } = await estado();
    expect(porTip(agentes, "Z11111A")?.convocatorias).toEqual([
      { fecha: "2026-11-30", practica: "PATIO" },
      { fecha: "2026-12-02", practica: "PATIO" },
    ]);
  });

  it("si el mes de la celda no es el del título ni el anterior, usa el del título y avisa", async () => {
    const subida = await importar(
      construirLibro({
        "ENERO 27  2027": [
          ["ANEXO II-ENERO 2027"],
          CABECERA_REGISTRO,
          convocado(serie("2027-03-14"), "NUS", "PATIO", GARCIA),
        ],
        ...REGISTROS,
      }),
    );
    expect(subida.avisos).toEqual([
      { pestana: "ENERO 27  2027", fila: 3, motivo: expect.stringMatching(/ENERO 2027/) },
    ]);
    const { agentes } = await estado();
    expect(porTip(agentes, "Z11111A")?.convocatorias).toEqual([
      { fecha: "2027-01-14", practica: "PATIO" },
    ]);
  });
});
