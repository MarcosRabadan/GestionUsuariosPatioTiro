import { deBajaEnActividad, type PeriodoDeBaja } from "../bajas/baja";
import type { Actividad } from "./calendario";

export interface UnidadDeAgente {
  codigo: string;
  nombre: string;
  burocratica: boolean;
}

export interface SesionDeAgente {
  /** `AAAA-MM-DD`. */
  fecha: string;
  practica: string;
  unidad: UnidadDeAgente;
  actividad: Actividad;
}

export interface AgenteConSesiones {
  tip: string;
  apellidos: string;
  nombre: string;
  empleo: string;
  /** Todas sus Sesiones, de todas las Actividades. */
  sesiones: SesionDeAgente[];
  /** Sus Bajas. Sin ellas, no está de baja en ninguna Actividad. */
  bajas?: PeriodoDeBaja[];
}

/** Un Agente convocado en el Cuadrante o en el Anexo de Extensible. No equivale a haberla hecho. */
export interface ConvocatoriaDeAgente {
  tip: string;
  /** `AAAA-MM-DD`. */
  fecha: string;
  practica: string;
  actividad: Actividad;
}

/** Fecha y Práctica de una Convocatoria, para enseñarla junto al Pendiente. */
export interface Convocado {
  /** `AAAA-MM-DD`. */
  fecha: string;
  practica: PracticaObligatoria;
}

/** Prácticas que pueden ser obligatorias. El Extensible no lo es nunca. */
export type PracticaObligatoria = "TIRO" | "PATIO";

export interface EstadoDeAgente {
  tip: string;
  apellidos: string;
  nombre: string;
  empleo: string;
  /** Su Unidad actual en la Actividad: la de su Sesión más reciente dentro de ella. */
  unidad: UnidadDeAgente;
  /** Fecha del primer tiro de la Actividad, o `null` si no lo ha hecho. */
  tiro: string | null;
  /** Fecha del primer patio de la Actividad, o `null` si no lo ha hecho. */
  patio: string | null;
  /** Fecha del primer Extensible de la Actividad, o `null`. Nunca cuenta para cumplir. */
  extensible: string | null;
  /** Prácticas obligatorias que le faltan. Vacío si cumple. */
  faltan: PracticaObligatoria[];
  /** Si ha hecho todas sus Prácticas obligatorias (si no, es Pendiente). */
  cumple: boolean;
  /**
   * Si tiene una Baja que afecta a la Actividad: no es Pendiente aunque le falte algo y no cuenta
   * en las cifras frente a Presentes.
   */
  deBaja: boolean;
  /** Convocatorias de la Actividad a Prácticas que le faltan, por fecha. */
  convocatorias: Convocado[];
  /** Fechas en las que está convocado a Extensible en la Actividad, aunque cumpla. */
  convocadoAExtensible: string[];
}

/** Las Prácticas de las pestañas de la lista: tiro, patio y extensible. */
export type PracticaHecha = "TIRO" | "PATIO" | "EXTENSIBLE";

/** Filtros de la lista de la Actividad. Se combinan entre ellos. */
export interface FiltrosDeEstado {
  /** Código de la Unidad actual del Agente en la Actividad. */
  unidad?: string;
  soloPendientes?: boolean;
  /** Texto libre: cada palabra tiene que aparecer en los apellidos, el nombre o el TIP. */
  buscar?: string;
}

/** Tiro y patio; solo tiro si la Unidad es Burocrática. */
export function practicasObligatorias(unidad: UnidadDeAgente): PracticaObligatoria[] {
  return unidad.burocratica ? ["TIRO"] : ["TIRO", "PATIO"];
}

/**
 * Estado de cada Agente con alguna Sesión en la Actividad, ordenado por Unidad y apellidos.
 * Es puro: recibe los datos ya leídos de la base de datos.
 */
export function estadoDeActividad(
  actividad: Actividad,
  agentes: AgenteConSesiones[],
  convocatorias: ConvocatoriaDeAgente[] = [],
): EstadoDeAgente[] {
  const deLaActividad = convocatorias
    .filter((c) => c.actividad.anio === actividad.anio && c.actividad.numero === actividad.numero)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  return agentes
    .flatMap((agente) => {
      const enActividad = agente.sesiones.filter(
        (s) => s.actividad.anio === actividad.anio && s.actividad.numero === actividad.numero,
      );
      const masReciente = [...enActividad].sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
      if (!masReciente) return [];
      const tiro = primeraFecha(enActividad, "TIRO");
      const patio = primeraFecha(enActividad, "PATIO");
      const hechas: Record<PracticaObligatoria, boolean> = { TIRO: !!tiro, PATIO: !!patio };
      const faltan = practicasObligatorias(masReciente.unidad).filter((p) => !hechas[p]);
      const convocado = deLaActividad.flatMap((c) =>
        c.tip === agente.tip && (faltan as string[]).includes(c.practica)
          ? [{ fecha: c.fecha, practica: c.practica as PracticaObligatoria }]
          : [],
      );
      return [
        {
          tip: agente.tip,
          apellidos: agente.apellidos,
          nombre: agente.nombre,
          empleo: agente.empleo,
          unidad: masReciente.unidad,
          tiro,
          patio,
          extensible: primeraFecha(enActividad, "EXTENSIBLE"),
          faltan,
          cumple: faltan.length === 0,
          deBaja: deBajaEnActividad(agente.bajas ?? [], actividad),
          convocatorias: convocado,
          convocadoAExtensible: fechasDeExtensible(
            deLaActividad,
            agente.tip,
            fechasDe(enActividad, "EXTENSIBLE"),
          ),
        },
      ];
    })
    .sort(compararPorUnidadYApellidos);
}

/**
 * Fechas de las Convocatorias a Extensible de un Agente, sin repetir y por fecha. El Extensible
 * no es obligatorio: se enseñan aunque cumpla. Las de `hechas` (fechas de sus Sesiones de
 * Extensible) no: ya lo ha hecho.
 */
export function fechasDeExtensible(
  convocatorias: readonly Pick<ConvocatoriaDeAgente, "tip" | "fecha" | "practica">[],
  tip: string,
  hechas: readonly string[] = [],
): string[] {
  const fechas = convocatorias
    .filter((c) => c.tip === tip && c.practica === "EXTENSIBLE" && !hechas.includes(c.fecha))
    .map((c) => c.fecha);
  return [...new Set(fechas)].sort();
}

interface AgenteOrdenable {
  unidad: { codigo: string };
  apellidos: string;
  nombre: string;
  tip: string;
}

/**
 * Orden de las listas de Agentes: por el código de su Unidad, después por apellidos y nombre, y
 * por TIP, para que el orden sea siempre el mismo entre páginas.
 */
export function compararPorUnidadYApellidos(a: AgenteOrdenable, b: AgenteOrdenable): number {
  return (
    a.unidad.codigo.localeCompare(b.unidad.codigo) ||
    a.apellidos.localeCompare(b.apellidos, "es") ||
    a.nombre.localeCompare(b.nombre, "es") ||
    a.tip.localeCompare(b.tip)
  );
}

/** Unidades actuales de los Agentes de la Actividad, sin repetir y ordenadas por código. */
export function unidadesDeEstado(estados: { unidad: UnidadDeAgente }[]): UnidadDeAgente[] {
  const porCodigo = new Map(estados.map((e) => [e.unidad.codigo, e.unidad]));
  return [...porCodigo.values()].sort((a, b) => a.codigo.localeCompare(b.codigo));
}

/** Una Unidad con las cifras de la tabla del último Cuadrante. */
export interface UnidadConCifras extends UnidadDeAgente {
  catalogo: number | null;
  presentes: number | null;
}

export interface TotalDeUnidad {
  unidad: UnidadDeAgente;
  /** Agentes de la Unidad (su Unidad actual en la Actividad) que cumplen y no están de baja. */
  cumplen: number;
  presentes: number | null;
  catalogo: number | null;
}

/**
 * Por Unidad, cuántos Agentes cumplen frente a sus Presentes y su Catálogo. Salen las Unidades
 * con algún Agente en la Actividad y las que tienen cifras del Cuadrante, por código.
 */
export function totalesPorUnidad(
  estados: EstadoDeAgente[],
  unidades: UnidadConCifras[],
): TotalDeUnidad[] {
  return unidadesDeLosTotales(estados, unidades).map(({ catalogo, presentes, ...unidad }) => ({
    unidad: { codigo: unidad.codigo, nombre: unidad.nombre, burocratica: unidad.burocratica },
    cumplen: estados.filter((e) => e.cumple && !e.deBaja && e.unidad.codigo === unidad.codigo)
      .length,
    presentes,
    catalogo,
  }));
}

/**
 * Unidades que salen en los totales, por código: las que tienen algún Agente en la lista y las
 * que tienen cifras del Cuadrante.
 */
export function unidadesDeLosTotales(
  agentes: { unidad: UnidadDeAgente }[],
  unidades: UnidadConCifras[],
): UnidadConCifras[] {
  const conAgentes = new Set(agentes.map((a) => a.unidad.codigo));
  return unidades
    .filter((u) => conAgentes.has(u.codigo) || u.catalogo !== null || u.presentes !== null)
    .sort((a, b) => a.codigo.localeCompare(b.codigo));
}

/**
 * Aplica los filtros a la lista de la Actividad. Con `hecha`, solo quedan los Agentes que han
 * hecho esa Práctica en la Actividad (la pestaña Tiro, Patio o Extensible).
 */
export function filtrarEstado(
  estados: EstadoDeAgente[],
  { hecha, ...filtros }: FiltrosDeEstado & { hecha?: PracticaHecha },
): EstadoDeAgente[] {
  const conPractica = hecha ? estados.filter((e) => fechaDePractica(e, hecha) !== null) : estados;
  return filtrarAgentes(conPractica, filtros, esPendiente);
}

/** La primera fecha en la que hizo la Práctica en la Actividad, o `null`. */
function fechaDePractica(estado: EstadoDeAgente, practica: PracticaHecha): string | null {
  if (practica === "TIRO") return estado.tiro;
  if (practica === "PATIO") return estado.patio;
  return estado.extensible;
}

/**
 * Aplica los filtros a una lista de Agentes. `pendiente` decide quién sale con «Solo Pendientes»:
 * en una Actividad, `esPendiente`; en el Año de Actividades, Pendiente en alguna de las dos.
 */
export function filtrarAgentes<T extends AgenteOrdenable>(
  agentes: T[],
  filtros: FiltrosDeEstado,
  pendiente: (agente: T) => boolean,
): T[] {
  const palabras = comparable(filtros.buscar ?? "")
    .split(/\s+/)
    .filter(Boolean);
  return agentes.filter((e) => {
    if (filtros.unidad && e.unidad.codigo !== filtros.unidad) return false;
    if (filtros.soloPendientes && !pendiente(e)) return false;
    if (palabras.length === 0) return true;
    const texto = comparable(`${e.apellidos} ${e.nombre}`);
    return palabras.every((p) => texto.includes(p) || e.tip.includes(sinSeparadores(p)));
  });
}

/** En mayúsculas y sin tildes, para buscar. */
function comparable(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
}

/** Como se guarda el TIP: sin guiones ni espacios. */
function sinSeparadores(texto: string): string {
  return texto.replace(/[-\s]/g, "");
}

function fechasDe(sesiones: SesionDeAgente[], practica: string): string[] {
  return sesiones.filter((s) => s.practica === practica).map((s) => s.fecha);
}

function primeraFecha(sesiones: SesionDeAgente[], practica: string): string | null {
  const fechas = sesiones
    .filter((s) => s.practica === practica)
    .map((s) => s.fecha)
    .sort();
  return fechas[0] ?? null;
}

/** Pendiente: le falta alguna Práctica obligatoria y no está de baja en la Actividad. */
export function esPendiente(estado: Pick<EstadoDeAgente, "cumple" | "deBaja">): boolean {
  return !estado.cumple && !estado.deBaja;
}
