import type { Celda } from "../pestana";
import { textoComparable } from "./texto";

/** Las categorías de jornada. */
export const PRACTICAS = ["TIRO", "PATIO", "EXTENSIBLE"] as const;
export type Practica = (typeof PRACTICAS)[number];

/** Día de un `SOLO TIRO DIA …`; el mes y el año faltan si no vienen escritos. */
export interface DiaIndicado {
  dia: number;
  mes: number | null;
  anio: number | null;
}

/** Lo que dice una celda de OBSERVACIONES. */
export type Observacion =
  /**
   * Vacía, o una nota que no dice qué Práctica se hizo. Si la nota dice cuál falta
   * («LE FALTA PATIO»), va en `falta`.
   */
  | { tipo: "sin-practica"; falta: Practica[] }
  /** Una Práctica (`TIRO`), o dos en el orden en que se hicieron (`PATIO -TIRO`). */
  | { tipo: "practicas"; practicas: Practica[] }
  /** `SOLO TIRO DIA 14/05/2026`, `SOLO PATIO DIA 4`, `SOLO TIRO 18/05/2026`. */
  | { tipo: "solo"; practica: Practica; dia: DiaIndicado }
  | { tipo: "desconocida" };

/**
 * Notas que no dicen qué Práctica se hizo ese día. La fila se lee como si OBSERVACIONES estuviera
 * vacía, salvo que la nota diga qué Práctica falta: esa no se cuenta.
 */
const NOTAS = [/^(LE )?FALTA\b/, /^(LE )?QUEDA\b/, /^PENDIENTE\b/];

const SOLO =
  /^SOLO (TIRO|PATIO|EXTENSIBLE)(?: (?:EL )?DIA)? (\d{1,2})(?: ?\/ ?(\d{1,2}))?(?: ?\/ ?(\d{2}|\d{4}))?$/;

/** Lee una celda de OBSERVACIONES. No mira `ANULADO`: eso es cosa de toda la fila. */
export function leerObservaciones(texto: string): Observacion {
  const valor = textoComparable(texto).replace(/\s+/g, " ");
  if (!valor) return { tipo: "sin-practica", falta: [] };
  if (NOTAS.some((nota) => nota.test(valor))) {
    const falta = PRACTICAS.filter((practica) => new RegExp(`\\b${practica}\\b`).test(valor));
    return { tipo: "sin-practica", falta };
  }

  const solo = SOLO.exec(valor);
  if (solo) {
    return {
      tipo: "solo",
      practica: solo[1] as Practica,
      dia: {
        dia: Number(solo[2]),
        mes: solo[3] ? Number(solo[3]) : null,
        anio: solo[4] ? Number(solo[4]) : null,
      },
    };
  }

  // «TIRO», «PATIO », «PATIO -TIRO», «TIRO-PATIO», «PATIO Y TIRO»…
  const partes = valor.split(/ ?(?:-|\/|\+|,|\bY\b) ?/).filter(Boolean);
  const practicas = partes.filter((p): p is Practica =>
    (PRACTICAS as readonly string[]).includes(p),
  );
  if (
    practicas.length === partes.length &&
    practicas.length >= 1 &&
    practicas.length <= 2 &&
    new Set(practicas).size === practicas.length
  ) {
    return { tipo: "practicas", practicas };
  }
  return { tipo: "desconocida" };
}

/** Si alguna celda de la fila dice `ANULADO` (en SSM va en una columna aparte). */
export function estaAnulada(fila: Celda[]): boolean {
  return fila.some(
    (celda) => typeof celda === "string" && /\bANULAD[OA]S?\b/.test(textoComparable(celda)),
  );
}
