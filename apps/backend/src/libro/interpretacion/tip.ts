import type { Celda } from "../pestana";

/** TIP normalizado: en mayúsculas y sin guiones ni espacios. `Z-58871-S` → `Z58871S`. */
export function normalizarTip(celda: Celda | undefined): string {
  if (celda === null || celda === undefined) return "";
  return String(celda).toUpperCase().replace(/[\s-]/g, "");
}
