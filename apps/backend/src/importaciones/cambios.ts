import type { Practica } from "../libro/interpretacion/observaciones";

/** Lo que identifica a una Sesión al comparar importaciones: TIP, fecha y Práctica. */
export interface SesionComparable {
  tip: string;
  fecha: string;
  practica: Practica;
}

export interface SesionGuardada extends SesionComparable {
  apellidos: string;
  nombre: string;
}

export interface Cambios {
  anadidas: number;
  desaparecen: number;
  seMantienen: number;
  /** Ordenadas por fecha, apellidos y Práctica. */
  sesionesQueDesaparecen: SesionGuardada[];
}

const clave = (s: SesionComparable) => `${s.tip}|${s.fecha}|${s.practica}`;

/**
 * Compara las Sesiones que dejaría la importación con las guardadas. Una Sesión repetida cuenta
 * una vez; una anulada en el Excel no está entre las nuevas, así que desaparece.
 */
export function compararSesiones(
  nuevas: readonly SesionComparable[],
  guardadas: readonly SesionGuardada[],
): Cambios {
  const clavesNuevas = new Set(nuevas.map(clave));
  const porClaveGuardada = new Map(guardadas.map((s) => [clave(s), s]));

  let seMantienen = 0;
  const sesionesQueDesaparecen: SesionGuardada[] = [];
  for (const [c, sesion] of porClaveGuardada) {
    if (clavesNuevas.has(c)) seMantienen++;
    else sesionesQueDesaparecen.push(sesion);
  }
  sesionesQueDesaparecen.sort(
    (a, b) =>
      a.fecha.localeCompare(b.fecha) ||
      a.apellidos.localeCompare(b.apellidos) ||
      a.practica.localeCompare(b.practica),
  );

  return {
    anadidas: clavesNuevas.size - seMantienen,
    desaparecen: sesionesQueDesaparecen.length,
    seMantienen,
    sesionesQueDesaparecen,
  };
}
