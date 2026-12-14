/**
 * Calendario de Actividades. Hay dos al año: la 1ª, de febrero a junio, y la 2ª, de septiembre
 * a enero del año siguiente («2ª Actividad 2026» acaba en enero de 2027). En julio y agosto no
 * hay Actividad. La Actividad no se guarda como tabla: sale de la fecha.
 */
export interface Actividad {
  anio: number;
  numero: 1 | 2;
}

/** Actividad de una fecha `AAAA-MM-DD`, o `null` si cae en julio o agosto. */
export function actividadDeFecha(fecha: string): Actividad | null {
  const anio = Number(fecha.slice(0, 4));
  const mes = Number(fecha.slice(5, 7));
  if (mes >= 2 && mes <= 6) return { anio, numero: 1 };
  if (mes >= 9) return { anio, numero: 2 };
  if (mes === 1) return { anio: anio - 1, numero: 2 };
  return null;
}

export function nombreDeActividad({ anio, numero }: Actividad): string {
  return `${numero}ª Actividad ${anio}`;
}

/** Para ordenar de la más reciente a la más antigua. */
export function compararActividades(a: Actividad, b: Actividad): number {
  return b.anio - a.anio || b.numero - a.numero;
}

/** Primer y último día (`AAAA-MM-DD`, incluidos) de la Actividad. */
export function periodoDeActividad({ anio, numero }: Actividad): { desde: string; hasta: string } {
  return numero === 1
    ? { desde: `${anio}-02-01`, hasta: `${anio}-06-30` }
    : { desde: `${anio}-09-01`, hasta: `${anio + 1}-01-31` };
}

/** Cuántas Actividades anteriores a la en curso se ofrecen como mínimo (tres años). */
const ANTERIORES_MINIMAS = 5;

/**
 * Actividades a las que se puede dar de alta un Agente manual, de la más reciente a la más
 * antigua: la en curso (en julio y agosto, la última que ha empezado) y las anteriores, nunca
 * una futura. Llegan al menos tres años atrás, y más si `masAntigua` (la Actividad más antigua
 * con Sesiones) es anterior.
 */
export function actividadesElegibles(hoy: string, masAntigua: Actividad | null): Actividad[] {
  const anio = Number(hoy.slice(0, 4));
  let actual: Actividad = actividadDeFecha(hoy) ?? { anio, numero: 1 };
  const lista: Actividad[] = [actual];
  const anterior = (a: Actividad): Actividad =>
    a.numero === 2 ? { anio: a.anio, numero: 1 } : { anio: a.anio - 1, numero: 2 };
  while (
    lista.length <= ANTERIORES_MINIMAS ||
    (masAntigua && compararActividades(actual, masAntigua) < 0)
  ) {
    actual = anterior(actual);
    lista.push(actual);
  }
  return lista;
}
