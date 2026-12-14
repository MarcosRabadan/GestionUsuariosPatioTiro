import type { Celda } from "../pestana";
import { textoComparable } from "./texto";

/** Columna (índice desde 0, A = 0) de cada cabecera de un bloque de Registro de Unidad. */
export interface Columnas {
  fechas: number;
  unidad: number | null;
  empleo: number | null;
  apellidos: number | null;
  nombre: number | null;
  tip: number;
  /** A veces falta: entonces la observación va justo después del TIP (o una más allá). */
  observaciones: number | null;
}

/**
 * Si la fila es una cabecera (tiene FECHAS y TIP, empiece en la columna que empiece),
 * devuelve dónde está cada columna; si no, `null`.
 */
export function leerCabecera(fila: Celda[]): Columnas | null {
  const indices = new Map<string, number>();
  fila.forEach((celda, i) => {
    const texto = textoComparable(celda);
    if (texto && !indices.has(texto)) indices.set(texto, i);
  });

  const fechas = indices.get("FECHAS") ?? indices.get("FECHA");
  const tip = indices.get("TIP");
  if (fechas === undefined || tip === undefined) return null;

  return {
    fechas,
    tip,
    unidad: indices.get("UNIDAD") ?? null,
    empleo: indices.get("EMPLEO") ?? null,
    apellidos: indices.get("APELLIDOS") ?? null,
    nombre: indices.get("NOMBRE") ?? null,
    observaciones: indices.get("OBSERVACIONES") ?? null,
  };
}
