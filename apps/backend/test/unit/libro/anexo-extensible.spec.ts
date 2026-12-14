import {
  esAnexoExtensible,
  interpretarAnexoExtensible,
} from "../../../src/libro/interpretacion/anexo-extensible";
import { interpretarLibro } from "../../../src/libro/interpretacion/interpretar-libro";
import type { Celda, Pestana } from "../../../src/libro/pestana";

// Datos inventados.
const CABECERA: Celda[] = ["Nº", "FECHAS", null, "UNIDAD", "EMPLEO", "APELLIDOS", "NOMBRE", "TIP"];

function anexo(nombre: string, filas: Celda[][]): Pestana {
  return {
    nombre,
    filas: [
      ["ANEXO VI"],
      ["JORNADAS ACTUALIZACION DEFENSA EXTENSIBLE"],
      ["DICIEMBRE 2026 (2ª ACTIVIDAD 2026)"],
      CABECERA,
      ...filas,
    ],
  };
}

describe("Anexo de Extensible", () => {
  it("se reconoce por el nombre de la pestaña o por su título", () => {
    expect(esAnexoExtensible({ nombre: "Extensible ", filas: [] })).toBe(true);
    expect(esAnexoExtensible(anexo("HOJA 3", []))).toBe(true);
    expect(esAnexoExtensible({ nombre: "ENERO 27 2027", filas: [["ANEXO II-ENERO 2027"]] })).toBe(
      false,
    );
  });

  it("el mes sale del título y de la celda solo se coge el día", () => {
    const leido = interpretarAnexoExtensible(
      anexo("EXTENSIBLE", [
        [1, "4 DICIEMBRE", null, "CINO", "CABO", "RUIZ", "ANA", "a-1"],
        [2, null, null, "AUTO", "GC", "SOL", "LUIS", "B2"],
        [3, "11 DICIEMBRE", null, null, null, null, null, null],
        [4, null, null, null, null, null, null, null],
        [],
        ["EL JEFE"],
      ]),
    );
    expect(leido.mes).toEqual({ mes: 12, anio: 2026 });
    expect(leido.avisos).toEqual([]);
    expect(
      leido.convocatorias.map(({ tip, fecha, practica, unidad, fila }) => ({
        tip,
        fecha,
        practica,
        unidad,
        fila,
      })),
    ).toEqual([
      { tip: "A1", fecha: "2026-12-04", practica: "EXTENSIBLE", unidad: "CINOLOGICO", fila: 5 },
      { tip: "B2", fecha: "2026-12-04", practica: "EXTENSIBLE", unidad: "AUTOMOVILISMO", fila: 6 },
      { tip: null, fecha: "2026-12-11", practica: "EXTENSIBLE", unidad: null, fila: 7 },
      { tip: null, fecha: "2026-12-11", practica: "EXTENSIBLE", unidad: null, fila: 8 },
    ]);
  });

  it("avisa del Agente sin TIP y del convocado sin fecha ni mes", () => {
    const leido = interpretarAnexoExtensible({
      nombre: "EXTENSIBLE",
      filas: [
        ["ANEXO EXTENSIBLE"],
        CABECERA,
        [1, null, null, "NUS", "GC", "SIN FECHA", "EVA", "C3"],
        [2, "4 DICIEMBRE 2026", null, "NUS", "GC", "SIN TIP", "EVA", null],
      ],
    });
    expect(leido.convocatorias).toEqual([]);
    expect(leido.avisos.map((a) => [a.fila, a.motivo])).toEqual([
      [
        1,
        "el título del Anexo de Extensible no dice su mes y su año: se usan las fechas de las celdas",
      ],
      [3, "Convocatoria a Extensible sin fecha"],
      [4, "Agente convocado a Extensible sin TIP"],
    ]);
  });

  it("sin fecha arriba, la Convocatoria es del mes del título, sin día", () => {
    const leido = interpretarAnexoExtensible(
      anexo("EXTENSIBLE", [
        [1, null, null, "NUS", "GC", "SIN DIA", "EVA", "C3"],
        [2, "11 DICIEMBRE", null, "NUS", "GC", "CON DIA", "EVA", "D4"],
      ]),
    );
    expect(leido.avisos).toEqual([]);
    expect(
      leido.convocatorias.map(({ tip, fecha, actividad }) => ({ tip, fecha, actividad })),
    ).toEqual([
      { tip: "C3", fecha: "2026-12", actividad: { anio: 2026, numero: 2 } },
      { tip: "D4", fecha: "2026-12-11", actividad: { anio: 2026, numero: 2 } },
    ]);
  });

  it("el Anexo «CADA VIERNES DE CADA MES», sin Nº ni fechas, coge el mes del Cuadrante", () => {
    const extensible: Pestana = {
      nombre: "EXTENSIBLE",
      filas: [
        ["ANEXO EXTENSIBLE"],
        ["PERSONAL ASISTENTE JORNADAS EXTENSIBLE"],
        ["CADA VIERNES DE CADA MES"],
        ["FECHAS", "UNIDAD", "EMPLEO", "APELLIDOS", "NOMBRE", "TIP", "OBSERVACIONES"],
        [null, "NUS", "GC", "LUNA PAZ", "ANA", 12345678, "EXTENSIBLE"],
        [null, "SSM", null, null, null, null, "EXTENSIBLE"],
        [],
        [null, "CODIGO", "CATALOGO", "PRESENTES"],
        ["NUS", 5082, 94, 76],
        ["INTERVENCION DE ARMAS", null, 8, null],
      ],
    };
    const leido = interpretarAnexoExtensible(extensible, { mes: 12, anio: 2026 });
    expect(leido.mes).toEqual({ mes: 12, anio: 2026 });
    expect(leido.avisos).toEqual([]);
    expect(
      leido.convocatorias.map(({ tip, fecha, unidad, fila }) => ({ tip, fecha, unidad, fila })),
    ).toEqual([{ tip: "12345678", fecha: "2026-12", unidad: "NUS", fila: 5 }]);

    const libro = interpretarLibro([
      { nombre: "DICIEMBRE 26  2026", filas: [["ANEXO II-DICIEMBRE 2026"]] },
      extensible,
    ]);
    expect(libro.anexoExtensible?.mes).toEqual({ mes: 12, anio: 2026 });
    expect(libro.anexoExtensible?.convocatorias.map((c) => c.fecha)).toEqual(["2026-12"]);
  });

  it("en el libro no se lee como Cuadrante ni como Registro de Unidad", () => {
    const libro = interpretarLibro([
      anexo("EXTENSIBLE", [[1, "4 DICIEMBRE", null, "NUS", "GC", "RUIZ", "ANA", "A1"]]),
    ]);
    expect(libro.cuadrante).toBeNull();
    expect(libro.registrosDeUnidad).toEqual([]);
    // Quien figura en el Anexo ha hecho el Extensible: es una Sesión, no un Registro.
    expect(
      libro.sesiones.map(({ tip, fecha, practica, unidad }) => ({ tip, fecha, practica, unidad })),
    ).toEqual([{ tip: "A1", fecha: "2026-12-04", practica: "EXTENSIBLE", unidad: "NUS" }]);
    expect(libro.anexoExtensible?.convocatorias).toHaveLength(1);
  });

  describe("quien figura en el Anexo ha hecho el Extensible", () => {
    const REGISTRO: Celda[] = [
      "FECHAS",
      "UNIDAD",
      "EMPLEO",
      "APELLIDOS",
      "NOMBRE",
      "TIP",
      "OBSERVACIONES",
    ];
    /** 01/12/2026 y 11/12/2026 como números de serie de Excel. */
    const DIC_1 = 46357;
    const DIC_11 = 46367;
    const extensibles = (pestanas: Pestana[]) =>
      interpretarLibro(pestanas)
        .sesiones.filter((s) => s.practica === "EXTENSIBLE")
        .map(({ tip, fecha, unidad, pestana }) => ({ tip, fecha, unidad, pestana }));

    it("sin Unidad en la fila, coge la de su Sesión más reciente del libro", () => {
      expect(
        extensibles([
          { nombre: "SSM", filas: [REGISTRO, [DIC_1, "SSM", "GC", "SOL", "EVA", "C3", "TIRO"]] },
          anexo("EXTENSIBLE", [[1, "4 DICIEMBRE", null, null, "GC", "SOL", "EVA", "C3"]]),
        ]),
      ).toEqual([{ tip: "C3", fecha: "2026-12-04", unidad: "SSM", pestana: "EXTENSIBLE" }]);
    });

    it("sin Unidad en ningún sitio, avisa y no la cuenta", () => {
      const libro = interpretarLibro([
        anexo("EXTENSIBLE", [[1, "4 DICIEMBRE", null, null, "GC", "SOL", "EVA", "C3"]]),
      ]);
      expect(libro.sesiones).toEqual([]);
      expect(libro.avisos.map((a) => [a.fila, a.motivo])).toEqual([
        [5, "Extensible sin Unidad: la fila no la dice y el Agente no sale en ningún Registro"],
      ]);
    });

    it("no se repite si el Registro de Unidad ya trae ese Extensible", () => {
      const registro: Pestana = {
        nombre: "NUS",
        filas: [REGISTRO, [DIC_11, "NUS", "GC", "SOL", "EVA", "C3", "EXTENSIBLE"]],
      };
      // El mismo día.
      expect(
        extensibles([
          registro,
          anexo("EXTENSIBLE", [[1, "11 DICIEMBRE", null, "NUS", "GC", "SOL", "EVA", "C3"]]),
        ]),
      ).toEqual([{ tip: "C3", fecha: "2026-12-11", unidad: "NUS", pestana: "NUS" }]);
      // El Anexo sin día: cualquier día del mes.
      expect(
        extensibles([
          registro,
          anexo("EXTENSIBLE", [[1, null, null, "NUS", "GC", "SOL", "EVA", "C3"]]),
        ]),
      ).toEqual([{ tip: "C3", fecha: "2026-12-11", unidad: "NUS", pestana: "NUS" }]);
    });
  });
});
