import type { Actividad } from "../../actividades/calendario";
import type { Celda } from "../pestana";
import { textoComparable } from "./texto";

const MS_POR_DIA = 24 * 60 * 60 * 1000;
/** Día 0 de los números de serie de Excel (sistema 1900, ya corregido el falso 29/02/1900). */
const ORIGEN_EXCEL = Date.UTC(1899, 11, 30);

/** Número de cada mes por su nombre en castellano, en mayúsculas y sin tildes. */
export const MESES: Record<string, number> = {
  ENERO: 1,
  FEBRERO: 2,
  MARZO: 3,
  ABRIL: 4,
  MAYO: 5,
  JUNIO: 6,
  JULIO: 7,
  AGOSTO: 8,
  SEPTIEMBRE: 9,
  SETIEMBRE: 9,
  OCTUBRE: 10,
  NOVIEMBRE: 11,
  DICIEMBRE: 12,
};

/** Resultado de leer una celda de FECHAS: uno o dos días `AAAA-MM-DD`, o por qué no se pudo. */
export type FechasLeidas = { dias: string[] } | { error: string };

/**
 * Fecha `AAAA-MM-DD` de un número de serie de Excel, o `null` si la celda no lo es.
 */
export function fechaDeSerie(celda: Celda | undefined): string | null {
  if (typeof celda !== "number" || !Number.isFinite(celda) || celda < 1) return null;
  const fecha = new Date(ORIGEN_EXCEL + Math.floor(celda) * MS_POR_DIA);
  return fecha.toISOString().slice(0, 10);
}

/**
 * Días de una celda de FECHAS. Entiende:
 * - el número de serie de Excel;
 * - `dd/mm/aaaa` (o `dd-mm-aa`) y `AAAA-MM-DD` en texto;
 * - texto en castellano de uno o dos días: «18 DE MARZO», «13-14 ABRIL», «23 Y 24 FEBRERO».
 *
 * Si el texto no trae año, se toma el de la Actividad de referencia del libro (ver
 * `fechaEnActividad`). Sin referencia, no se puede saber y se devuelve un error.
 */
export function leerFechas(celda: Celda | undefined, referencia: Actividad | null): FechasLeidas {
  const serie = fechaDeSerie(celda);
  if (serie) return { dias: [serie] };
  if (typeof celda !== "string") return { error: "no tiene fecha" };

  const texto = textoComparable(celda).replace(/\s+/g, " ");
  if (!texto) return { error: "no tiene fecha" };
  const noSeEntiende = { error: `la fecha «${celda.trim()}» no se entiende` };

  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(texto);
  if (iso) return unDia(componer(Number(iso[1]), Number(iso[2]), Number(iso[3])), noSeEntiende);

  const numerica = /^(\d{1,2}) ?[/.-] ?(\d{1,2}) ?[/.-] ?(\d{2}|\d{4})$/.exec(texto);
  if (numerica) {
    const anio = anioCompleto(Number(numerica[3]));
    return unDia(componer(anio, Number(numerica[2]), Number(numerica[1])), noSeEntiende);
  }

  // «13-14 ABRIL», «23 Y 24 FEBRERO», «18 DE MARZO», «4 DE MAYO DE 2026»…
  const conMes =
    /^(\d{1,2})(?: ?(?:-|Y|AL|,) ?(\d{1,2}))? (?:DE )?([A-Z]+)(?: (?:DE )?(\d{4}))?$/.exec(texto);
  const mes = conMes?.[3] ? MESES[conMes[3]] : undefined;
  if (!conMes || !mes) return noSeEntiende;

  const dias = [conMes[1], conMes[2]].filter((d): d is string => d !== undefined).map(Number);
  const fechas: string[] = [];
  for (const dia of dias) {
    let fecha: string | null;
    if (conMes[4]) fecha = componer(Number(conMes[4]), mes, dia);
    else if (referencia) fecha = fechaEnActividad(dia, mes, referencia);
    else return { error: `la fecha «${celda.trim()}» no trae año y el libro no dice su Actividad` };
    if (!fecha) return noSeEntiende;
    fechas.push(fecha);
  }
  return { dias: fechas };
}

/**
 * Fecha de un día y mes sin año, en la Actividad más reciente que no sea posterior a la de
 * referencia. Con la «2ª Actividad 2026»: febrero a diciembre son de 2026 y enero de 2027.
 * Con la «1ª Actividad 2027»: enero a junio son de 2027 y septiembre a diciembre de 2026.
 */
export function fechaEnActividad(dia: number, mes: number, referencia: Actividad): string | null {
  const { anio, numero } = referencia;
  let anioDeFecha: number;
  if (numero === 2) anioDeFecha = mes === 1 ? anio + 1 : anio;
  else anioDeFecha = mes >= 7 ? anio - 1 : anio;
  return componer(anioDeFecha, mes, dia);
}

/** `AAAA-MM-DD` si el día existe en el calendario; si no (31 de febrero…), `null`. */
export function componer(anio: number, mes: number, dia: number): string | null {
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (fecha.getUTCFullYear() !== anio || fecha.getUTCMonth() !== mes - 1) return null;
  if (fecha.getUTCDate() !== dia) return null;
  return fecha.toISOString().slice(0, 10);
}

/** «26» → 2026. */
export function anioCompleto(anio: number): number {
  return anio < 100 ? 2000 + anio : anio;
}

function unDia(fecha: string | null, siNo: FechasLeidas): FechasLeidas {
  return fecha ? { dias: [fecha] } : siNo;
}
