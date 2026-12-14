import { periodoDeActividad, type Actividad } from "../actividades/calendario";

/** Periodo de una Baja. Las fechas son `AAAA-MM-DD` y se incluyen los dos extremos. */
export interface PeriodoDeBaja {
  desde: string;
  /** `null` si la Baja no tiene fecha de fin. */
  hasta: string | null;
}

/**
 * Si la Baja afecta a la Actividad: su periodo se solapa con el de la Actividad, aunque sea un
 * día. Es la única regla de «está de baja en esta Actividad»; todo lo que la necesite pasa por
 * aquí o por `deBajaEnActividad`.
 */
export function bajaAfectaActividad(baja: PeriodoDeBaja, actividad: Actividad): boolean {
  const periodo = periodoDeActividad(actividad);
  return baja.desde <= periodo.hasta && (baja.hasta === null || baja.hasta >= periodo.desde);
}

/** Si alguna de las Bajas de un Agente afecta a la Actividad. */
export function deBajaEnActividad(bajas: PeriodoDeBaja[], actividad: Actividad): boolean {
  return bajas.some((baja) => bajaAfectaActividad(baja, actividad));
}

/** Agrupa las Bajas por TIP, para dárselas a cada Agente. */
export function bajasPorTip<T extends PeriodoDeBaja & { tip: string }>(
  bajas: T[],
): Map<string, T[]> {
  const porTip = new Map<string, T[]>();
  for (const baja of bajas) porTip.set(baja.tip, [...(porTip.get(baja.tip) ?? []), baja]);
  return porTip;
}
