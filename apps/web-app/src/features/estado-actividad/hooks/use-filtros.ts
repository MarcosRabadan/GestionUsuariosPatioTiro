import type { ActividadesEstadoData } from "@patio-tiro/api-types";
import { useState } from "react";

export interface Filtros {
  /** Código de la Unidad, o `""` para todas. */
  unidad: string;
  soloPendientes: boolean;
  buscar: string;
}

const SIN_FILTROS: Filtros = { unidad: "", soloPendientes: false, buscar: "" };

/**
 * Filtros y página de la lista. El backend los aplica: aquí solo se guardan y se pasan a la
 * consulta. Al cambiar un filtro se vuelve a la primera página.
 */
export function useFiltros() {
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS);
  const [pagina, setPagina] = useState(1);
  const cambiar = (cambios: Partial<Filtros>) => {
    setFiltros((f) => ({ ...f, ...cambios }));
    setPagina(1);
  };
  return {
    filtros,
    cambiar,
    pagina,
    cambiarPagina: setPagina,
    hayFiltros: Object.keys(aQuery(filtros)).length > 0,
  };
}

/** Parámetros de la consulta: solo los filtros que se están usando, y la página si no es la 1. */
export function aQuery(filtros: Filtros, pagina = 1): NonNullable<ActividadesEstadoData["query"]> {
  const buscar = filtros.buscar.trim();
  return {
    ...(filtros.unidad ? { unidad: filtros.unidad } : {}),
    ...(filtros.soloPendientes ? { soloPendientes: true } : {}),
    ...(buscar ? { buscar } : {}),
    ...(pagina > 1 ? { pagina } : {}),
  };
}
