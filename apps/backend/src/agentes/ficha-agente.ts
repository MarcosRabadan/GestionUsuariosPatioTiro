import { compararActividades, type Actividad } from "../actividades/calendario";
import type {
  AgenteConSesiones,
  SesionDeAgente,
  UnidadDeAgente,
} from "../actividades/estado-actividad";

/** EXCEL: sale de un Registro de Unidad. MANUAL: Sesión manual, añadida desde la app. */
export type OrigenDeSesion = "EXCEL" | "MANUAL";

export interface SesionGuardadaDeAgente extends SesionDeAgente {
  id: number;
  origen: OrigenDeSesion;
}

export interface SesionDeFicha {
  id: number;
  /** `AAAA-MM-DD`. */
  fecha: string;
  practica: string;
  unidad: UnidadDeAgente;
  origen: OrigenDeSesion;
}

export interface SesionesDeActividad {
  actividad: Actividad;
  /** De la más antigua a la más reciente. */
  sesiones: SesionDeFicha[];
}

export interface FichaDeAgente {
  tip: string;
  apellidos: string;
  nombre: string;
  empleo: string;
  /** Su Unidad actual: la de su Sesión más reciente, o `null` si no tiene Sesiones. */
  unidad: UnidadDeAgente | null;
  /** Sus Sesiones agrupadas por Actividad, de la más reciente a la más antigua. */
  actividades: SesionesDeActividad[];
}

/** Ficha de un Agente con todas sus Sesiones. Es pura: recibe los datos ya leídos. */
export function fichaDeAgente(
  agente: Omit<AgenteConSesiones, "sesiones"> & { sesiones: SesionGuardadaDeAgente[] },
): FichaDeAgente {
  const ordenadas = [...agente.sesiones].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const grupos = new Map<string, SesionesDeActividad>();
  for (const sesion of ordenadas) {
    const clave = `${sesion.actividad.anio}-${sesion.actividad.numero}`;
    const grupo = grupos.get(clave) ?? { actividad: sesion.actividad, sesiones: [] };
    grupo.sesiones.push(sesionDeFicha(sesion));
    grupos.set(clave, grupo);
  }
  return {
    tip: agente.tip,
    apellidos: agente.apellidos,
    nombre: agente.nombre,
    empleo: agente.empleo,
    unidad: ordenadas.at(-1)?.unidad ?? null,
    actividades: [...grupos.values()].sort((a, b) => compararActividades(a.actividad, b.actividad)),
  };
}

function sesionDeFicha({ id, fecha, practica, unidad, origen }: SesionGuardadaDeAgente) {
  return { id, fecha, practica, unidad, origen };
}
