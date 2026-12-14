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
 * `2026-11-30` → `30/11/2026`; `2026-12` (el Extensible del Anexo, sin día) → `diciembre 2026`.
 */
export function formatearFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  if (!dia) return `${MESES[Number(mes) - 1]} ${anio}`;
  return `${dia}/${mes}/${anio}`;
}
