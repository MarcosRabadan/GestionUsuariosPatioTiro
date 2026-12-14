import * as XLSX from "xlsx";

export type FilaDeLibro = (string | number | null)[];

/** Cabecera de un bloque de Registro de Unidad. */
export const CABECERA_REGISTRO: FilaDeLibro = [
  "FECHAS",
  "UNIDAD",
  "EMPLEO",
  "APELLIDOS",
  "NOMBRE",
  "TIP",
  "OBSERVACIONES",
];

/** Número de serie de Excel de una fecha `AAAA-MM-DD`. */
export function serieExcel(fecha: string): number {
  return Math.round((Date.parse(`${fecha}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000);
}

/**
 * Construye en memoria un libro de Excel inventado, con las pestañas en el orden dado.
 * Por defecto en `.xls` antiguo (BIFF8), como el que llega cada mes.
 */
export function construirLibro(
  pestanas: Record<string, FilaDeLibro[]>,
  formato: "xls" | "xlsx" = "xls",
): Buffer {
  const libro = XLSX.utils.book_new();
  for (const [nombre, filas] of Object.entries(pestanas)) {
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filas), nombre);
  }
  return XLSX.write(libro, { type: "buffer", bookType: formato === "xls" ? "biff8" : "xlsx" });
}
