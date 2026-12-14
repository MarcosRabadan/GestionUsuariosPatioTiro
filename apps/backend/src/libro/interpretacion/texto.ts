import type { Celda } from "../pestana";

/** Texto de una celda para comparar: sin espacios en los extremos, en mayúsculas y sin tildes. */
export function textoComparable(celda: Celda | undefined): string {
  if (celda === null || celda === undefined) return "";
  return String(celda).normalize("NFD").replace(/\p{M}/gu, "").trim().toUpperCase();
}

/** Texto de una celda tal como viene, solo sin espacios en los extremos. */
export function textoTalCual(celda: Celda | undefined): string {
  if (celda === null || celda === undefined) return "";
  return String(celda).trim();
}
