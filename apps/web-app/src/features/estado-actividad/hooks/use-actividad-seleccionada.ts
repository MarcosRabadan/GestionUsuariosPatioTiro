import type { ActividadDto } from "@patio-tiro/api-types";
import { useState } from "react";

/** Clave de una Actividad en el selector: `2026-2`. */
export function claveDeActividad(actividad: Pick<ActividadDto, "anio" | "numero">): string {
  return `${actividad.anio}-${actividad.numero}`;
}

/**
 * Actividad que se consulta. Por defecto la más reciente con datos: la primera de la lista,
 * que llega ya ordenada.
 */
export function useActividadSeleccionada(actividades: ActividadDto[]) {
  const [clave, setClave] = useState<string | null>(null);
  const seleccionada =
    actividades.find((a) => claveDeActividad(a) === clave) ?? actividades[0] ?? null;
  return { seleccionada, seleccionar: setClave };
}
