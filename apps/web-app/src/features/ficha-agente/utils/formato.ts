import type { SesionDeFichaDto } from "@patio-tiro/api-types";

const FORMATO_FECHA = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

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

/** `2026-11-30` → `30/11/2026`; `2026-12` (Extensible del Anexo, sin día) → `diciembre 2026`. */
export function fechaCorta(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  if (!dia) return `${MESES[Number(mes) - 1]} ${anio}`;
  return FORMATO_FECHA.format(new Date(`${fecha}T00:00:00Z`));
}

const NOMBRE_PRACTICA: Record<SesionDeFichaDto["practica"], string> = {
  TIRO: "Tiro",
  PATIO: "Patio",
  EXTENSIBLE: "Extensible",
};

export function nombreDePractica(practica: SesionDeFichaDto["practica"]): string {
  return NOMBRE_PRACTICA[practica];
}
