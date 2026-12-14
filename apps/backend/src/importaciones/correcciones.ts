import type { SesionComparable } from "./cambios";

/** Lo que la persona ha corregido a mano y que la importación tiene que respetar. */
export interface Correcciones {
  /** TIP de los Agentes borrados, ya resueltos con las Equivalencias de TIP. */
  agentesBorrados: readonly string[];
  /** Sesiones eliminadas, con el TIP ya resuelto con las Equivalencias de TIP. */
  sesionesEliminadas: readonly SesionComparable[];
  /** Sesiones manuales: ninguna importación las toca. */
  sesionesManuales: readonly SesionComparable[];
}

/**
 * Filas del Excel que la importación no guarda por una corrección a mano. El resumen de la
 * importación las enseña para que no parezca que faltan datos.
 */
export interface Ignoradas {
  agentesBorrados: number;
  sesionesEliminadas: number;
}

export interface SesionesCorregidas<S> {
  /** Las Sesiones del Excel que se guardan como origen EXCEL. */
  sesiones: S[];
  ignoradas: Ignoradas;
}

const clave = (s: SesionComparable) => `${s.tip}|${s.fecha}|${s.practica}`;

/**
 * Aplica las correcciones a mano a las Sesiones del Excel. Es el único sitio que fija el orden:
 *
 * 1. Equivalencias de TIP: ya vienen aplicadas (`conEquivalencias` en el servicio), porque
 *    también cambian el Cuadrante y los TIP dudosos. Todo lo de abajo compara ya con el TIP
 *    correcto.
 * 2. Agentes borrados: se ignoran todas sus filas. (Sus Convocatorias las quita
 *    `sinAgentesBorrados`.)
 * 3. Sesiones eliminadas: se ignoran las que coinciden en TIP, fecha y Práctica.
 * 4. Unión con las Sesiones manuales: si el Excel trae la misma, queda la manual, que es la
 *    que ya está guardada. No cuenta como ignorada: la Sesión sigue estando.
 */
export function aplicarCorrecciones<S extends SesionComparable>(
  sesiones: readonly S[],
  correcciones: Correcciones,
): SesionesCorregidas<S> {
  const ignoradas: Ignoradas = { agentesBorrados: 0, sesionesEliminadas: 0 };

  const borrados = new Set(correcciones.agentesBorrados);
  const sinBorrados = sesiones.filter((s) => {
    const borrado = borrados.has(s.tip);
    if (borrado) ignoradas.agentesBorrados++;
    return !borrado;
  });

  const eliminadas = new Set(correcciones.sesionesEliminadas.map(clave));
  const sinEliminadas = sinBorrados.filter((s) => {
    const eliminada = eliminadas.has(clave(s));
    if (eliminada) ignoradas.sesionesEliminadas++;
    return !eliminada;
  });

  const manuales = new Set(correcciones.sesionesManuales.map(clave));
  const sinManuales = sinEliminadas.filter((s) => !manuales.has(clave(s)));

  return { sesiones: sinManuales, ignoradas };
}

/** Las filas (Convocatorias, por ejemplo) sin las de los Agentes borrados. */
export function sinAgentesBorrados<F extends { tip: string | null }>(
  filas: readonly F[],
  agentesBorrados: readonly string[],
): F[] {
  const borrados = new Set(agentesBorrados);
  return filas.filter((f) => f.tip === null || !borrados.has(f.tip));
}
