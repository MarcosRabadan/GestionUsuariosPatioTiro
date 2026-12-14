import type { ConvocadoDto, EstadoAgenteDto, PracticaObligatoria } from "@patio-tiro/api-types";

const NOMBRE: Record<PracticaObligatoria, string> = { TIRO: "tiro", PATIO: "patio" };

/** Pendiente: le falta alguna Práctica obligatoria y no está de baja en la Actividad. */
export function esPendiente(agente: Pick<EstadoAgenteDto, "cumple" | "deBaja">): boolean {
  return !agente.cumple && !agente.deBaja;
}

/** «De baja», «Cumple», o lo que le falta al Pendiente: «Falta patio», «Falta tiro y patio». */
export function textoDeCumplimiento(
  agente: Pick<EstadoAgenteDto, "cumple" | "faltan" | "deBaja">,
): string {
  if (agente.deBaja) return "De baja";
  if (agente.cumple) return "Cumple";
  return `Falta ${agente.faltan.map((p) => NOMBRE[p]).join(" y ")}`;
}

/** «convocado el 11/01 a patio»: el Cuadrante lo cita, pero no es una Sesión hecha. */
export function textoDeConvocatoria({ fecha, practica }: ConvocadoDto): string {
  const [, mes, dia] = fecha.split("-");
  return `convocado el ${dia}/${mes} a ${NOMBRE[practica]}`;
}

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/**
 * «Convocado a Extensible el 15/01», o «Convocado a Extensible en diciembre» si el Anexo no dice
 * el día (`2026-12`): el Anexo de Extensible lo cita, pero no es una Sesión hecha.
 */
export function textoDeConvocadoAExtensible(fecha: string): string {
  const [, mes, dia] = fecha.split("-");
  if (!dia) return `Convocado a Extensible en ${MESES[Number(mes) - 1]}`;
  return `Convocado a Extensible el ${dia}/${mes}`;
}
