import type { Celda, Pestana } from "../../../src/libro/pestana";
import { interpretarLibro } from "../../../src/libro/interpretacion/interpretar-libro";

const CABECERA = ["FECHAS", "UNIDAD", "EMPLEO", "APELLIDOS", "NOMBRE", "TIP", "OBSERVACIONES"];

/** 30/11/2026 como número de serie de Excel. */
const NOV_30_2026 = 46356;

function pestana(nombre: string, filas: Celda[][]): Pestana {
  return { nombre, filas };
}

describe("interpretación del libro", () => {
  it("convierte cada fila con TIP, fecha y TIRO o PATIO en una Sesión de su Actividad", () => {
    const { sesiones } = interpretarLibro([
      pestana("NUS", [
        ["NUCLEO DE SERVICIOS"],
        [],
        CABECERA,
        [NOV_30_2026, "NUS", "GC", "GARCIA LOPEZ", "ANA", "Z-58871-S", " tiro "],
      ]),
    ]);

    expect(sesiones).toEqual([
      {
        tip: "Z58871S",
        apellidos: "GARCIA LOPEZ",
        nombre: "ANA",
        empleo: "GC",
        fecha: "2026-11-30",
        practica: "TIRO",
        unidad: "NUS",
        actividad: { anio: 2026, numero: 2 },
        pestana: "NUS",
        fila: 4,
      },
    ]);
  });

  it("encuentra la cabecera aunque la pestaña empiece en la columna B", () => {
    const { sesiones } = interpretarLibro([
      pestana("SSM", [
        [null, "MARIVENT"],
        [null, ...CABECERA],
        [null, NOV_30_2026, "SSM", "CABO 1º", "PEREZ", "LUIS", "D88090A", "PATIO"],
      ]),
    ]);
    expect(sesiones).toHaveLength(1);
    expect(sesiones[0]).toMatchObject({ tip: "D88090A", practica: "PATIO", fila: 3 });
  });

  it("ignora títulos, filas vacías y cabeceras repetidas a mitad de pestaña", () => {
    const { sesiones } = interpretarLibro([
      pestana("NUS", [
        ["NUCLEO DE SERVICIOS"],
        CABECERA,
        [NOV_30_2026, "NUS", "GC", "A", "B", "T1", "TIRO"],
        [],
        ["SEGUNDO BLOQUE"],
        [null, ...CABECERA],
        [null, NOV_30_2026, "NUS", "GC", "C", "D", "T2", "PATIO"],
      ]),
    ]);
    expect(sesiones.map((s) => s.tip)).toEqual(["T1", "T2"]);
  });

  it("sin cabecera OBSERVACIONES, la lee después del TIP saltando la columna de numeración", () => {
    const sinObservaciones = CABECERA.slice(0, 6);
    const { sesiones } = interpretarLibro([
      pestana("GEDEX", [
        sinObservaciones,
        [NOV_30_2026, "GEDEX", "GC", "A", "B", "T1", "TIRO"],
        [NOV_30_2026, "GEDEX", "GC", "C", "D", "T2", 7, "PATIO"],
      ]),
    ]);
    expect(sesiones.map((s) => [s.tip, s.practica])).toEqual([
      ["T1", "TIRO"],
      ["T2", "PATIO"],
    ]);
  });

  it("una pestaña vacía no da error", () => {
    expect(interpretarLibro([pestana("UHEL", [])]).sesiones).toEqual([]);
  });

  it("ignora la pestaña del Cuadrante", () => {
    const libro = interpretarLibro([
      pestana("DICIEMBRE 26  2026", [CABECERA, [NOV_30_2026, "NUS", "GC", "A", "B", "T1", "TIRO"]]),
      pestana("BUROCRÁTICO", []),
      pestana("UHEL", []),
    ]);
    expect(libro.sesiones).toEqual([]);
    expect(libro.registrosDeUnidad).toEqual(["BUROCRÁTICO", "UHEL"]);
  });

  it("lee los alias de Unidad como su Unidad canónica", () => {
    const fila = (unidad: string, tip: string): Celda[] => [
      NOV_30_2026,
      unidad,
      "GC",
      "A",
      "B",
      tip,
      "TIRO",
    ];
    const { sesiones } = interpretarLibro([
      pestana("CINOLÓGICO", [CABECERA, fila("CINO", "T1"), fila("CINOLO", "T2")]),
      pestana("AUTOMOVILISMO", [CABECERA, fila("AUTO", "T3"), fila("AUTOMOVILISO", "T4")]),
      pestana("BUROCRATICO", [CABECERA, fila("I.ARMAS", "T5"), fila("GATI", "T6")]),
    ]);
    expect(sesiones.map((s) => s.unidad)).toEqual([
      "CINOLOGICO",
      "CINOLOGICO",
      "AUTOMOVILISMO",
      "AUTOMOVILISMO",
      "I.ARMAS",
      "GATI",
    ]);
  });

  it("guarda apellidos, nombre y Empleo tal como vienen", () => {
    const { sesiones } = interpretarLibro([
      pestana("NUS", [
        CABECERA,
        [NOV_30_2026, "NUS", "GUA.CIVIL", "De la Peña", "José M.", "T1", "TIRO"],
      ]),
    ]);
    expect(sesiones[0]).toMatchObject({
      apellidos: "De la Peña",
      nombre: "José M.",
      empleo: "GUA.CIVIL",
    });
  });

  it("las filas con TIP que no sabe interpretar dan un aviso; las que no tienen TIP, no", () => {
    const { sesiones, avisos } = interpretarLibro([
      pestana("NUS", [
        CABECERA,
        [NOV_30_2026, "NUS", "GC", "A", "B", "T2", "PATIO -TIRO"], // dos Prácticas, un día
        [NOV_30_2026, "NUS", "GC", "A", "B", null, "TIRO"], // sin TIP
        [46238, "NUS", "GC", "A", "B", "T3", "TIRO"], // 04/08/2026: fuera de Actividad
      ]),
    ]);
    expect(sesiones).toEqual([]);
    expect(avisos.map((a) => [a.pestana, a.fila])).toEqual([
      ["NUS", 2],
      ["NUS", 4],
    ]);
  });
});
