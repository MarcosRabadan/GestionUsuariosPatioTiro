import { actividadesAnioOptions } from "@patio-tiro/api-types";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Paginacion } from "../../../components/shared/Paginacion";
import { aQuery, type Filtros } from "../hooks/use-filtros";
import { FiltrosLista } from "./FiltrosLista";
import { ListaAgentesAnio } from "./ListaAgentesAnio";
import { TotalesAnio } from "./TotalesAnio";

interface TotalAnioProps {
  anio: number;
  filtros: Filtros;
  onCambiarFiltros: (cambios: Partial<Filtros>) => void;
  pagina: number;
  onCambiarPagina: (pagina: number) => void;
  hayFiltros: boolean;
}

/**
 * «Total AAAA», el Año de Actividades: arriba, por Unidad, los que cumplen la 1ª, la 2ª y las
 * dos; debajo, los Agentes con una columna por Actividad. Mismos filtros que una Actividad.
 */
export function TotalAnio({
  anio,
  filtros,
  onCambiarFiltros,
  pagina,
  onCambiarPagina,
  hayFiltros,
}: TotalAnioProps) {
  const total = useQuery({
    ...actividadesAnioOptions({ path: { anio }, query: aQuery(filtros, pagina) }),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      {total.data && <TotalesAnio nombre={total.data.nombre} totales={total.data.totales} />}
      <FiltrosLista
        filtros={filtros}
        unidades={total.data?.unidades ?? []}
        onCambiar={onCambiarFiltros}
      />
      {total.isLoading && <p className="text-sm text-muted">Cargando…</p>}
      {total.isError && <p className="text-sm text-danger">No se puede cargar el Total.</p>}
      {total.data && (
        <>
          <ListaAgentesAnio agentes={total.data.agentes} hayFiltros={hayFiltros} />
          <Paginacion
            pagina={total.data.pagina}
            porPagina={total.data.porPagina}
            total={total.data.total}
            onCambiar={onCambiarPagina}
            deshabilitada={total.isPlaceholderData}
          />
        </>
      )}
    </>
  );
}
