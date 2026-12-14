import type { Practica } from "@patio-tiro/api-types";

/** `2026-11-30` → `30/11/2026`; `2026-12` (Extensible del Anexo, sin día) → `diciembre 2026`. */
export function fechaCorta(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  if (!dia) return `${MESES[Number(mes) - 1]} ${anio}`;
  return `${dia}/${mes}/${anio}`;
}

// La app se usa en España: la hora se enseña en la de Madrid, sea cual sea la del navegador.
const FECHA_Y_HORA = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Madrid",
});

/** Instante ISO → `13/12/2026 10:05`, en hora de Madrid. */
export function fechaYHora(instante: string): string {
  return FECHA_Y_HORA.format(new Date(instante)).replace(",", "");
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

/** `{ mes: 1, anio: 2027 }` → `enero de 2027`. */
export function mesYAnio({ mes, anio }: { mes: number; anio: number }): string {
  return `${MESES[mes - 1] ?? mes} de ${anio}`;
}

const NOMBRE_PRACTICA: Record<Practica, string> = {
  TIRO: "Tiro",
  PATIO: "Patio",
  EXTENSIBLE: "Extensible",
};

export function nombreDePractica(practica: Practica): string {
  return NOMBRE_PRACTICA[practica];
}
