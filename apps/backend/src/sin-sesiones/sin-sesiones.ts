import { compararActividades, type Actividad } from "../actividades/calendario";
import { deBajaEnActividad } from "../bajas/baja";
import {
  compararPorUnidadYApellidos,
  type AgenteConSesiones,
  type UnidadDeAgente,
} from "../actividades/estado-actividad";

export interface AgenteSinSesiones {
  tip: string;
  apellidos: string;
  nombre: string;
  empleo: string;
  /**
   * Su Unidad actual: como no tiene Sesiones en la Actividad consultada, es la de su Sesión más
   * reciente de las Actividades anteriores.
   */
  unidad: UnidadDeAgente;
  /** Última Actividad anterior en la que tiene Sesiones. */
  ultimaActividad: Actividad;
  /** Fecha de su Sesión más reciente en las Actividades anteriores. */
  ultimaSesion: string;
  /** Si tiene una Baja que afecta a la Actividad consultada: entonces no es Sin Sesiones. */
  deBaja: boolean;
}

/**
 * Agentes Sin Sesiones en la Actividad: tienen Sesiones en Actividades anteriores, pero ninguna
 * en la consultada. Las Actividades posteriores no cuentan. Ordenados por Unidad y apellidos.
 * Incluye a quien está de baja en la consultada, marcado con `deBaja`, para enseñarlo aparte.
 * Es puro: recibe los datos ya leídos de la base de datos.
 */
export function agentesSinSesiones(
  consultada: Actividad,
  agentes: AgenteConSesiones[],
): AgenteSinSesiones[] {
  // compararActividades ordena de la más reciente a la más antigua: > 0 es «anterior».
  const esAnterior = (a: Actividad) => compararActividades(a, consultada) > 0;
  const esConsultada = (a: Actividad) => compararActividades(a, consultada) === 0;
  return agentes
    .flatMap((agente) => {
      if (agente.sesiones.some((s) => esConsultada(s.actividad))) return [];
      const masReciente = agente.sesiones
        .filter((s) => esAnterior(s.actividad))
        .sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
      if (!masReciente) return [];
      return [
        {
          tip: agente.tip,
          apellidos: agente.apellidos,
          nombre: agente.nombre,
          empleo: agente.empleo,
          unidad: masReciente.unidad,
          ultimaActividad: masReciente.actividad,
          ultimaSesion: masReciente.fecha,
          deBaja: deBajaEnActividad(agente.bajas ?? [], consultada),
        },
      ];
    })
    .sort(compararPorUnidadYApellidos);
}
