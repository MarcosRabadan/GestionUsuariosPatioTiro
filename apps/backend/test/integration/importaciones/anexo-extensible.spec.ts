import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libros inventados: ningún dato es real. Los TIP y nombres son propios de este fichero, porque
// la base de datos de los tests se comparte entre ficheros.
const TITULO = "JORNADAS ACTUALIZACION DEFENSA EXTENSIBLE";
const CABECERA_ANEXO: FilaDeLibro = [
  "Nº",
  "FECHAS",
  null,
  "UNIDAD",
  "EMPLEO",
  "APELLIDOS",
  "NOMBRE",
  "TIP",
];

function registro(fecha: string, tip: string, practica: string, apellidos: string): FilaDeLibro {
  return [serieExcel(fecha), "NUS", "GC", apellidos, "EVA", tip, practica];
}

/** Fila del Anexo de Extensible; sin Agente es una plaza libre. */
function convocadoExtensible(
  numero: number,
  fecha: string | number | null,
  agente?: { apellidos: string; tip: string },
): FilaDeLibro {
  return agente
    ? [numero, fecha, null, "NUS", "GC", agente.apellidos, "EVA", agente.tip]
    : [numero, fecha, null, null, null, null, null, null];
}

const PRADO = { apellidos: "PRADO RÍOS", tip: "E-70001-A" }; // cumple
const VEGA = { apellidos: "VEGA SOL", tip: "E70002B" }; // le falta patio
const ERRONEO = { apellidos: "MORA LUZ", tip: "E700033C" }; // TIP erróneo de E70003C

const REGISTROS = {
  NUS: [
    CABECERA_REGISTRO,
    registro("2026-10-05", PRADO.tip, "TIRO", PRADO.apellidos),
    registro("2026-10-06", PRADO.tip, "PATIO", PRADO.apellidos),
    registro("2026-10-05", VEGA.tip, "TIRO", VEGA.apellidos),
    registro("2026-10-05", "E70003C", "TIRO", "MORA LUZ"),
    registro("2026-10-02", ERRONEO.tip, "TIRO", "MORA LUZ"),
  ],
};

function anexoDeEnero(): FilaDeLibro[] {
  return [
    [TITULO],
    ["ENERO 2027 (2ª ACTIVIDAD 2026)"],
    CABECERA_ANEXO,
    convocadoExtensible(1, "15 ENERO", PRADO),
    convocadoExtensible(2, null, VEGA), // coge la fecha de la fila de arriba
    convocadoExtensible(3, null), // plaza libre del 15
    [],
    convocadoExtensible(4, serieExcel("2027-01-22"), ERRONEO),
    convocadoExtensible(5, null),
  ];
}

interface AgenteRespuesta {
  tip: string;
  cumple: boolean;
  extensible: string | null;
  convocatorias: { fecha: string; practica: string }[];
  convocadoAExtensible: string[];
}

describe("importación del Anexo de Extensible", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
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

  async function confirmar(id: string, decisiones: unknown[] = []) {
    await request(servidor())
      .post(`/api/v1/importaciones/${id}/confirmar`)
      .send({ decisiones })
      .expect(201);
  }

  async function agente(tip: string): Promise<AgenteRespuesta | undefined> {
    const respuesta = await request(servidor())
      .get("/api/v1/actividades/2026/2/estado")
      .query({ buscar: tip })
      .expect(200);
    return (respuesta.body.agentes as AgenteRespuesta[]).find((a) => a.tip === tip);
  }

  async function ficha(tip: string): Promise<{ convocadoAExtensible: string[] }> {
    const respuesta = await request(servidor()).get(`/api/v1/agentes/${tip}`).expect(200);
    return respuesta.body;
  }

  it("quien está en el Anexo ha hecho el Extensible, con la fecha de la fila de arriba", async () => {
    // Primero se fusiona el TIP erróneo para tener una Equivalencia de TIP guardada.
    const primera = await subir(construirLibro(REGISTROS));
    const caso = (primera.tipsDudosos as { id: string; identidades: { tip: string }[] }[]).find(
      (c) => c.identidades.some((i) => i.tip === ERRONEO.tip),
    );
    await confirmar(primera.id, [{ caso: caso!.id, decision: "FUSIONAR", tipCorrecto: "E70003C" }]);

    const subida = await subir(construirLibro({ ...REGISTROS, EXTENSIBLE: anexoDeEnero() }));
    expect(subida).toMatchObject({
      anexoExtensible: "EXTENSIBLE",
      convocadosExtensible: 3,
      plazasLibresExtensible: 2,
      // La pestaña EXTENSIBLE no es un Registro de Unidad ni el Cuadrante.
      registrosDeUnidad: ["NUS"],
      cuadrante: null,
      // Las 5 de los Registros y las 3 del Anexo («PERSONAL ASISTENTE»: lo han hecho).
      sesiones: 8,
    });
    await confirmar(subida.id);

    // Ya lo ha hecho: no se marca además como Convocado.
    const prado = await agente("E70001A");
    expect(prado).toMatchObject({
      cumple: true,
      extensible: "2027-01-15",
      convocadoAExtensible: [],
    });
    expect(prado?.convocatorias).toEqual([]);
    expect(await agente("E70002B")).toMatchObject({
      cumple: false,
      extensible: "2027-01-15",
    });
    // Con la Equivalencia de TIP aplicada, la Sesión es del Agente correcto.
    expect((await agente("E70003C"))?.extensible).toBe("2027-01-22");

    expect(await ficha("E70001A")).toMatchObject({ convocadoAExtensible: [] });

    await request(servidor()).delete(`/api/v1/equivalencias/${ERRONEO.tip}`).expect(204);
  });

  it("reconoce la pestaña por su título aunque se llame de otra forma", async () => {
    const subida = await subir(construirLibro({ ...REGISTROS, "ANEXO VI": anexoDeEnero() }));
    expect(subida).toMatchObject({
      anexoExtensible: "ANEXO VI",
      convocadosExtensible: 3,
      plazasLibresExtensible: 2,
      cuadrante: null,
    });
  });

  it("cada importación sustituye todo el Extensible del Anexo", async () => {
    const otroMes: FilaDeLibro[] = [
      [TITULO],
      ["ENERO 2027 (2ª ACTIVIDAD 2026)"],
      CABECERA_ANEXO,
      convocadoExtensible(1, "29 ENERO", VEGA),
    ];
    await confirmar((await subir(construirLibro({ ...REGISTROS, EXTENSIBLE: otroMes }))).id);

    expect((await agente("E70001A"))?.extensible).toBeNull();
    expect(await agente("E70002B")).toMatchObject({
      extensible: "2027-01-29",
      convocadoAExtensible: [],
    });
    expect((await ficha("E70001A")).convocadoAExtensible).toEqual([]);
  });

  it("un libro sin pestaña EXTENSIBLE deja sin Convocados a Extensible", async () => {
    const subida = await subir(construirLibro(REGISTROS));
    expect(subida).toMatchObject({
      anexoExtensible: null,
      convocadosExtensible: 0,
      plazasLibresExtensible: 0,
    });
    await confirmar(subida.id);

    expect((await agente("E70002B"))?.convocadoAExtensible).toEqual([]);
  });
});
