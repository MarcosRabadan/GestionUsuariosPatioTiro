const FORMATO = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** `2026-12-01T10:00:00.000Z` → `01/12/2026`, en la hora del equipo. */
export function diaDe(fechaHora: string): string {
  return FORMATO.format(new Date(fechaHora));
}
