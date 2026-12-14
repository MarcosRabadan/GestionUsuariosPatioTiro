import {
  actividadesListarOptions,
  bajasCrearMutation,
  sinSesionesListarOptions,
} from "@patio-tiro/api-types";
import { ConfirmDialog, Label } from "@patio-tiro/ui";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Paginacion } from "../../../components/shared/Paginacion";
import { claveDeActividad, useActividadSeleccionada } from "../../estado-actividad";
import { formatearFecha, inicioDeActividad } from "../utils/fechas";
import { ListaSinSesiones } from "./ListaSinSesiones";

/**
 * Agentes Sin Sesiones en la Actividad: tienen Sesiones en Actividades anteriores, pero ninguna
 * en esta. Quien tiene una Baja que afecta a la Actividad no es Sin Sesiones: se ve aparte. Desde
 * aquí se le puede dar de baja desde el primer día de la Actividad; la Baja se cambia en su ficha.
 */
export function SinSesiones() {
  const actividades = useQuery(actividadesListarOptions());
  const { seleccionada, seleccionar } = useActividadSeleccionada(actividades.data ?? []);
  const [unidad, setUnidad] = useState("");
  const [pagina, setPagina] = useState(1);
  const [verDeBaja, setVerDeBaja] = useState(false);
  const idDeBaja = useId();
  // TIP del Agente al que se va a dar de baja, mientras se confirma.
  const [aDarDeBaja, setADarDeBaja] = useState<string | null>(null);

  const ruta = { anio: seleccionada?.anio ?? 0, numero: seleccionada?.numero ?? 0 };
  const queryClient = useQueryClient();
  // Una Baja cambia todas las Actividades con las que se solapa: se recarga todo.
  const darDeBaja = useMutation({
    ...bajasCrearMutation(),
    onSuccess: () => {
      setADarDeBaja(null);
      return queryClient.invalidateQueries();
    },
  });

  const lista = useQuery({
    ...sinSesionesListarOptions({
      path: ruta,
      query: { ...(unidad ? { unidad } : {}), ...(pagina > 1 ? { pagina } : {}) },
    }),
    enabled: seleccionada !== null,
    placeholderData: keepPreviousData,
  });

  if (actividades.isLoading) return <p className="text-sm text-muted">Cargando…</p>;
  if (actividades.isError) {
    return <p className="text-sm text-danger">No se pueden cargar las Actividades.</p>;
  }
  if (!seleccionada) {
    return (
      <p className="text-sm text-muted">
        Todavía no hay Sesiones. Importa el Excel del mes para empezar.
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-1">
          <Label htmlFor="actividad">Actividad</Label>
          <select
            id="actividad"
            value={claveDeActividad(seleccionada)}
            onChange={(e) => {
              seleccionar(e.target.value);
              setUnidad("");
              setPagina(1);
            }}
            className="h-10 rounded-control border border-border bg-background px-3 text-sm"
          >
            {(actividades.data ?? []).map((a) => (
              <option key={claveDeActividad(a)} value={claveDeActividad(a)}>
                {a.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="unidad">Unidad</Label>
          <select
            id="unidad"
            value={unidad}
            onChange={(e) => {
              setUnidad(e.target.value);
              setPagina(1);
            }}
            className="h-10 rounded-control border border-border bg-background px-3 text-sm"
          >
            <option value="">Todas</option>
            {(lista.data?.unidades ?? []).map((u) => (
              <option key={u.codigo} value={u.codigo}>
                {u.nombre}
              </option>
            ))}
          </select>
        </div>
        <label className="flex h-10 items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={verDeBaja}
            onChange={(e) => setVerDeBaja(e.target.checked)}
            className="size-4 accent-primary"
          />
          Ver de baja
          {lista.data ? ` (${lista.data.deBaja.length})` : ""}
        </label>
      </div>

      {lista.isLoading && <p className="text-sm text-muted">Cargando…</p>}
      {lista.isError && <p className="text-sm text-danger">No se puede cargar la lista.</p>}
      {lista.data && (
        <>
          <ListaSinSesiones
            agentes={lista.data.agentes}
            vacia={
              unidad
                ? "Ningún Agente de esta Unidad está Sin Sesiones."
                : "Ningún Agente está Sin Sesiones en esta Actividad."
            }
            accion={{
              texto: "Dar de baja",
              deshabilitada: darDeBaja.isPending,
              onAccion: setADarDeBaja,
            }}
          />
          <Paginacion
            pagina={lista.data.pagina}
            porPagina={lista.data.porPagina}
            total={lista.data.total}
            onCambiar={setPagina}
            deshabilitada={lista.isPlaceholderData}
          />
        </>
      )}

      {verDeBaja && lista.data && (
        <section aria-labelledby={idDeBaja} className="flex flex-col gap-2">
          <h2 id={idDeBaja} className="text-base font-semibold">
            De baja
          </h2>
          <ListaSinSesiones
            agentes={lista.data.deBaja}
            vacia="Nadie sin Sesiones está de baja en esta Actividad."
          />
        </section>
      )}

      {aDarDeBaja && (
        <ConfirmDialog
          title="Dar de baja"
          confirmLabel="Dar de baja"
          variant="primary"
          pending={darDeBaja.isPending}
          error={darDeBaja.isError ? "No se ha podido dar de baja." : null}
          onConfirm={() =>
            darDeBaja.mutate({
              path: { tip: aDarDeBaja },
              body: { desde: inicioDeActividad(seleccionada) },
            })
          }
          onCancel={() => {
            darDeBaja.reset();
            setADarDeBaja(null);
          }}
        >
          Se pone una Baja al Agente con TIP {aDarDeBaja} desde el{" "}
          {formatearFecha(inicioDeActividad(seleccionada))}, primer día de la {seleccionada.nombre},
          sin fecha de fin. Se puede cambiar o quitar en su ficha.
        </ConfirmDialog>
      )}
    </section>
  );
}
