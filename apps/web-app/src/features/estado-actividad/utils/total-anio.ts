import type { ActividadDto, EnActividadDto, PracticaObligatoria } from "@patio-tiro/api-types";
import { claveDeActividad } from "../hooks/use-actividad-seleccionada";

const NOMBRE: Record<PracticaObligatoria, string> = { TIRO: "tiro", PATIO: "patio" };

/** Clave del Año de Actividades en el selector: `total-2026`. */
export function claveDeTotal(anio: number): string {
  return `total-${anio}`;
}

/** El año de una clave `total-2026`, o `null` si la clave es de una Actividad. */
export function anioDeClave(clave: string): number | null {
  const [, anio] = /^total-(\d+)$/.exec(clave) ?? [];
  return anio ? Number(anio) : null;
}

export interface OpcionDelSelector {
  clave: string;
  nombre: string;
}

/**
 * Opciones del selector: cada Actividad (llegan de la más reciente a la más antigua) y, tras
 * las de cada año, su «Total AAAA».
 */
export function opcionesDelSelector(actividades: ActividadDto[]): OpcionDelSelector[] {
  return actividades.flatMap((a, i) => {
    const opcion = { clave: claveDeActividad(a), nombre: a.nombre };
    const ultimaDelAnio = actividades[i + 1]?.anio !== a.anio;
    return ultimaDelAnio
      ? [opcion, { clave: claveDeTotal(a.anio), nombre: `Total ${a.anio}` }]
      : [opcion];
  });
}

/** «Cumple», «Pendiente: falta patio», «sin Sesiones» o «De baja». */
export function textoEnActividad({ situacion, faltan }: EnActividadDto): string {
  switch (situacion) {
    case "CUMPLE":
      return "Cumple";
    case "PENDIENTE":
      return `Pendiente: falta ${faltan.map((p) => NOMBRE[p]).join(" y ")}`;
    case "SIN_SESIONES":
      return "sin Sesiones";
    case "DE_BAJA":
      return "De baja";
  }
}
