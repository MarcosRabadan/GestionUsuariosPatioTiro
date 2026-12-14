/** Avisos del alta que no impiden guardar. */

/** «El 10/12/2026 no es viernes» si la fecha (`AAAA-MM-DD`) del Extensible no cae en viernes. */
export function avisoDeExtensible(fecha: string): string | null {
  const dia = new Date(`${fecha}T00:00:00Z`);
  if (!fecha || Number.isNaN(dia.getTime()) || dia.getUTCDay() === 5) return null;
  const [anio, mes, diaDelMes] = fecha.split("-");
  return `El ${diaDelMes}/${mes}/${anio} no es viernes`;
}

/** Con una Unidad Burocrática el Patio no es obligatorio: se avisa, pero se puede guardar. */
export function notaDeBurocratico(
  unidad: { nombre: string; burocratica: boolean } | undefined,
  patioMarcado: boolean,
): string | null {
  if (!unidad?.burocratica || !patioMarcado) return null;
  return `${unidad.nombre} solo tiene obligatorio el tiro`;
}
