import { actividadesEstadoOptions, actividadesListarOptions } from "@patio-tiro/api-types";
import { Label } from "@patio-tiro/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Paginacion } from "../../../components/shared/Paginacion";
import { claveDeActividad, useActividadSeleccionada } from "../hooks/use-actividad-seleccionada";
import { aQuery, useFiltros } from "../hooks/use-filtros";
import { EliminarActividad } from "./EliminarActividad";
import { ExportarPendientes } from "./ExportarPendientes";
import { FiltrosLista } from "./FiltrosLista";
import { ListaAgentes } from "./ListaAgentes";
import { PestanasPractica, textoDeNadieHaHecho, type Pestana } from "./PestanasPractica";
import { TotalAnio } from "./TotalAnio";
import { TotalesUnidades } from "./TotalesUnidades";
import { anioDeClave, claveDeTotal, opcionesDelSelector } from "../utils/total-anio";

/**
 * Selector de Actividad (o de «Total AAAA», el Año de Actividades), los totales por Unidad, los filtros y la lista de sus Agentes. */
export function EstadoActividad() {
  const actividades = useQuery(actividadesListarOptions());
  const { seleccionada, seleccionar } = useActividadSeleccionada(actividades.data ?? []);
  // Año del «Total AAAA» elegido, o `null` si se consulta una Actividad.
  const [anioTotal, setAnioTotal] = useState<number | null>(null);
  const { filtros, cambiar, pagina, cambiarPagina, hayFiltros } = useFiltros();
  // Pestaña de la lista: todos, o quienes han hecho tiro, patio o extensible en la Actividad.
  const [pestana, setPestana] = useState<Pestana>(null);
  // Resumen de la última Actividad eliminada: se enseña aunque ya no quede ninguna.
  const [eliminada, setEliminada] = useState<string | null>(null);
  const avisoEliminada = eliminada && (
    <p role="status" className="text-sm text-success">
      {eliminada}
    </p>
  );
  const estado = useQuery({
    ...actividadesEstadoOptions({
      path: { anio: seleccionada?.anio ?? 0, numero: seleccionada?.numero ?? 0 },
      query: { ...aQuery(filtros, pagina), ...(pestana ? { hecha: pestana } : {}) },
    }),
    enabled: seleccionada !== null && anioTotal === null,
    // Mientras llega la lista filtrada se sigue viendo la anterior (y el filtro no parpadea).
    placeholderData: keepPreviousData,
  });

  if (actividades.isLoading) return <p className="text-sm text-muted">Cargando…</p>;
  if (actividades.isError) {
    return <p className="text-sm text-danger">No se pueden cargar las Actividades.</p>;
  }
  if (!seleccionada) {
    return (
      <div className="flex flex-col gap-2">
        {avisoEliminada}
        <p className="text-sm text-muted">
          Todavía no hay Sesiones. Importa el Excel del mes para empezar.
        </p>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      {avisoEliminada}
      <div className="flex flex-col gap-1">
        <Label htmlFor="actividad">Actividad</Label>
        <select
          id="actividad"
          value={anioTotal !== null ? claveDeTotal(anioTotal) : claveDeActividad(seleccionada)}
          onChange={(e) => {
            const anio = anioDeClave(e.target.value);
            setAnioTotal(anio);
            if (anio === null) seleccionar(e.target.value);
            // La Unidad elegida puede no tener Agentes en la otra Actividad.
            cambiar({ unidad: "" });
          }}
          className="h-10 rounded-control border border-border bg-background px-3 text-sm"
        >
          {opcionesDelSelector(actividades.data ?? []).map((o) => (
            <option key={o.clave} value={o.clave}>
              {o.nombre}
            </option>
          ))}
        </select>
      </div>
      {anioTotal !== null ? (
        <TotalAnio
          anio={anioTotal}
          filtros={filtros}
          onCambiarFiltros={cambiar}
          pagina={pagina}
          onCambiarPagina={cambiarPagina}
          hayFiltros={hayFiltros}
        />
      ) : (
        <>
          {estado.data && <TotalesUnidades totales={estado.data.totales} />}
          <FiltrosLista
            filtros={filtros}
            unidades={estado.data?.unidades ?? []}
            onCambiar={cambiar}
          />
          <div className="flex flex-wrap items-center gap-2">
            <ExportarPendientes actividad={seleccionada} unidad={filtros.unidad} />
            <EliminarActividad actividad={seleccionada} onEliminada={setEliminada} />
          </div>
          <PestanasPractica
            elegida={pestana}
            onElegir={(p) => {
              setPestana(p);
              cambiarPagina(1);
            }}
          />
          {estado.isLoading && <p className="text-sm text-muted">Cargando…</p>}
          {estado.isError && (
            <p className="text-sm text-danger">No se puede cargar la Actividad.</p>
          )}
          {estado.data && (
            <>
              <ListaAgentes
                agentes={estado.data.agentes}
                hayFiltros={hayFiltros}
                textoVacia={pestana ? textoDeNadieHaHecho(pestana) : undefined}
              />
              <Paginacion
                pagina={estado.data.pagina}
                porPagina={estado.data.porPagina}
                total={estado.data.total}
                onCambiar={cambiarPagina}
                deshabilitada={estado.isPlaceholderData}
              />
            </>
          )}
        </>
      )}
    </section>
  );
}
