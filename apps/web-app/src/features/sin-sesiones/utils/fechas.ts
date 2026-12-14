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
 * `2026-03-12` → `12/03/2026`; `2026-12` (el Extensible del Anexo, sin día) → `diciembre 2026`.
 */
export function formatearFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  if (!dia) return `${MESES[Number(mes) - 1]} ${anio}`;
  return `${dia}/${mes}/${anio}`;
}

/** Primer día de la Actividad: la 1ª empieza en febrero y la 2ª en septiembre. */
export function inicioDeActividad({ anio, numero }: { anio: number; numero: number }): string {
  return `${anio}-${numero === 1 ? "02" : "09"}-01`;
}
