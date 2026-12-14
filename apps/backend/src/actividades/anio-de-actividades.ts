import { deBajaEnActividad, type PeriodoDeBaja } from "../bajas/baja";
import type { Actividad } from "./calendario";
import {
  compararPorUnidadYApellidos,
  esPendiente,
  type EstadoDeAgente,
  type PracticaObligatoria,
  type UnidadConCifras,
  type UnidadDeAgente,
  unidadesDeLosTotales,
} from "./estado-actividad";

/**
 * Año de Actividades: la 1ª y la 2ª Actividad de un mismo año juntas (de febrero a enero del año
 * siguiente). No tiene reglas propias: combina el estado de cada Actividad (`estadoDeActividad`)
 * y las Bajas (`deBajaEnActividad`).
 */
export function actividadesDelAnio(anio: number): { primera: Actividad; segunda: Actividad } {
  return { primera: { anio, numero: 1 }, segunda: { anio, numero: 2 } };
}

/** Cómo quedó un Agente en una de las dos Actividades del año. */
export type SituacionEnActividad = "CUMPLE" | "PENDIENTE" | "SIN_SESIONES" | "DE_BAJA";

export interface EnActividad {
  situacion: SituacionEnActividad;
  /** Prácticas obligatorias que le faltan si es Pendiente; vacío en otro caso. */
  faltan: PracticaObligatoria[];
}

export interface AgenteDelAnio {
  tip: string;
  apellidos: string;
  nombre: string;
  empleo: string;
  /** La de su Sesión más reciente del año: la de la 2ª si tiene Sesiones en ella. */
  unidad: UnidadDeAgente;
  primera: EnActividad;
  segunda: EnActividad;
}

/**
 * Cada Agente con alguna Sesión en la 1ª o en la 2ª Actividad del año, ordenado por Unidad y
 * apellidos. Recibe el estado ya calculado de cada Actividad y las Bajas por TIP.
 */
export function estadoDelAnio(
  { primera, segunda }: { primera: Actividad; segunda: Actividad },
  estados: { primera: EstadoDeAgente[]; segunda: EstadoDeAgente[] },
  bajasDe: Map<string, PeriodoDeBaja[]>,
): AgenteDelAnio[] {
  const deLaPrimera = new Map(estados.primera.map((e) => [e.tip, e]));
  const deLaSegunda = new Map(estados.segunda.map((e) => [e.tip, e]));
  const tips = new Set([...deLaPrimera.keys(), ...deLaSegunda.keys()]);
  return [...tips]
    .map((tip) => {
      const enPrimera = deLaPrimera.get(tip);
      const enSegunda = deLaSegunda.get(tip);
      // Uno de los dos existe siempre: el TIP sale de alguna de las dos listas.
      const datos = (enSegunda ?? enPrimera) as EstadoDeAgente;
      const bajas = bajasDe.get(tip) ?? [];
      return {
        tip,
        apellidos: datos.apellidos,
        nombre: datos.nombre,
        empleo: datos.empleo,
        unidad: datos.unidad,
        primera: enActividad(enPrimera, deBajaEnActividad(bajas, primera)),
        segunda: enActividad(enSegunda, deBajaEnActividad(bajas, segunda)),
      };
    })
    .sort(compararPorUnidadYApellidos);
}

function enActividad(estado: EstadoDeAgente | undefined, deBaja: boolean): EnActividad {
  // Quien está de baja no sale en Sin Sesiones ni como Pendiente.
  if (deBaja || estado?.deBaja) return { situacion: "DE_BAJA", faltan: [] };
  if (!estado) return { situacion: "SIN_SESIONES", faltan: [] };
  if (esPendiente(estado)) return { situacion: "PENDIENTE", faltan: estado.faltan };
  return { situacion: "CUMPLE", faltan: [] };
}

/** Pendiente en alguna de las dos Actividades del año. */
export function pendienteEnElAnio(agente: Pick<AgenteDelAnio, "primera" | "segunda">): boolean {
  return agente.primera.situacion === "PENDIENTE" || agente.segunda.situacion === "PENDIENTE";
}

export interface TotalDelAnioDeUnidad {
  unidad: UnidadDeAgente;
  /** Agentes de la Unidad que cumplen la 1ª y no están de baja en ella. */
  cumplenPrimera: number;
  /** Lo mismo en la 2ª. */
  cumplenSegunda: number;
  /** Los que cumplen la 1ª y la 2ª. */
  cumplenAmbas: number;
  presentes: number | null;
  catalogo: number | null;
}

/**
 * Por Unidad (la del Agente en el año), cuántos cumplen la 1ª, la 2ª y las dos frente a sus
 * Presentes y su Catálogo. Salen las mismas Unidades que en los totales de una Actividad.
 */
export function totalesDelAnio(
  agentes: AgenteDelAnio[],
  unidades: UnidadConCifras[],
): TotalDelAnioDeUnidad[] {
  return unidadesDeLosTotales(agentes, unidades).map(({ catalogo, presentes, ...unidad }) => {
    const deLaUnidad = agentes.filter((a) => a.unidad.codigo === unidad.codigo);
    const cumplePrimera = (a: AgenteDelAnio) => a.primera.situacion === "CUMPLE";
    const cumpleSegunda = (a: AgenteDelAnio) => a.segunda.situacion === "CUMPLE";
    return {
      unidad: { codigo: unidad.codigo, nombre: unidad.nombre, burocratica: unidad.burocratica },
      cumplenPrimera: deLaUnidad.filter(cumplePrimera).length,
      cumplenSegunda: deLaUnidad.filter(cumpleSegunda).length,
      cumplenAmbas: deLaUnidad.filter((a) => cumplePrimera(a) && cumpleSegunda(a)).length,
      presentes,
      catalogo,
    };
  });
}
