import { textoComparable } from "./texto";

export interface UnidadCanonica {
  /** Código estable, sin tildes: es la clave en la base de datos. */
  codigo: string;
  /** Nombre canónico para mostrar. */
  nombre: string;
  /** Si pertenece al colectivo Burocrático (su única Práctica obligatoria es el tiro). */
  burocratica: boolean;
  /** Otras formas en las que aparece en el Excel, además del código. */
  alias: string[];
}

export const UNIDADES: readonly UnidadCanonica[] = [
  { codigo: "NUS", nombre: "NUS", burocratica: false, alias: [] },
  { codigo: "SSM", nombre: "SSM", burocratica: false, alias: [] },
  { codigo: "USECIC", nombre: "USECIC", burocratica: false, alias: [] },
  { codigo: "CINOLOGICO", nombre: "CINOLÓGICO", burocratica: false, alias: ["CINO", "CINOLO"] },
  { codigo: "SEPRONA", nombre: "SEPRONA", burocratica: false, alias: [] },
  {
    codigo: "AUTOMOVILISMO",
    nombre: "AUTOMOVILISMO",
    burocratica: false,
    alias: ["AUTO", "AUTOMOVILISO"],
  },
  { codigo: "GEDEX", nombre: "GEDEX", burocratica: false, alias: [] },
  { codigo: "UHEL", nombre: "UHEL", burocratica: false, alias: [] },
  { codigo: "I.ARMAS", nombre: "I.ARMAS", burocratica: true, alias: [] },
  { codigo: "GATI", nombre: "GATI", burocratica: true, alias: [] },
];

/** Pestaña que agrupa los Registros de las Unidades Burocráticas (I.ARMAS, GATI). */
const PESTANA_BUROCRATICO = "BUROCRATICO";

const clave = (texto: string) => textoComparable(texto).replace(/\s+/g, "");

const porAlias = new Map<string, UnidadCanonica>(
  UNIDADES.flatMap((u) => [u.codigo, u.nombre, ...u.alias].map((a) => [clave(a), u] as const)),
);

/** Unidad canónica de un texto del Excel (código o alias), o `null` si no se reconoce. */
export function resolverUnidad(texto: string): UnidadCanonica | null {
  return porAlias.get(clave(texto)) ?? null;
}

/** Si una pestaña es un Registro de Unidad (y no el Cuadrante u otra cosa). */
export function esRegistroDeUnidad(nombrePestana: string): boolean {
  return clave(nombrePestana) === PESTANA_BUROCRATICO || resolverUnidad(nombrePestana) !== null;
}
