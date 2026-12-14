import * as XLSX from "xlsx";
import type { Celda, Pestana } from "./pestana";

export class LibroIlegibleError extends Error {
  constructor() {
    super("El fichero no es un libro de Excel que se pueda leer");
  }
}

/**
 * Convierte un libro de Excel (`.xls` antiguo o `.xlsx`) en sus pestañas con sus celdas.
 * Es lo único que conoce SheetJS; no sabe nada del dominio.
 */
export function leerLibro(contenido: Buffer): Pestana[] {
  let libro: XLSX.WorkBook;
  try {
    libro = XLSX.read(contenido, { type: "buffer", dense: false });
  } catch {
    throw new LibroIlegibleError();
  }
  if (libro.SheetNames.length === 0) throw new LibroIlegibleError();
  return libro.SheetNames.map((nombre) => ({ nombre, filas: leerFilas(libro.Sheets[nombre]) }));
}

function leerFilas(hoja: XLSX.WorkSheet | undefined): Celda[][] {
  const rango = hoja?.["!ref"];
  if (!hoja || !rango) return [];
  // Desde A1 aunque el rango empiece más abajo: así la posición de cada celda es la del Excel.
  const { e: fin } = XLSX.utils.decode_range(rango);
  const filas: Celda[][] = [];
  for (let f = 0; f <= fin.r; f++) {
    const fila: Celda[] = [];
    for (let c = 0; c <= fin.c; c++) {
      fila.push(valorDeCelda(hoja[XLSX.utils.encode_cell({ r: f, c })] as XLSX.CellObject));
    }
    filas.push(fila);
  }
  return filas;
}

function valorDeCelda(celda: XLSX.CellObject | undefined): Celda {
  if (!celda || celda.v === undefined || celda.t === "e" || celda.t === "z") return null;
  if (celda.v instanceof Date) return celda.v.toISOString();
  return celda.v;
}
