import {
  equivalenciasBorrarMutation,
  equivalenciasBorrarRevisadoMutation,
  equivalenciasListarOptions,
  equivalenciasListarRevisadosOptions,
  type EquivalenciaTipDto,
  type TipDudosoRevisadoDto,
} from "@patio-tiro/api-types";
import { Button } from "@patio-tiro/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, type ReactNode } from "react";

/**
 * Equivalencias de TIP guardadas y TIP dudosos ya revisados. Borrar cualquiera de ellos hace que
 * la siguiente importación vuelva a tratar los dos TIP por separado y a preguntar.
 */
export function Equivalencias() {
  return (
    <div className="flex flex-col gap-8">
      <ListaEquivalencias />
      <ListaRevisados />
    </div>
  );
}

function useBorrado<T>(mutationOptions: T) {
  const queryClient = useQueryClient();
  return { ...mutationOptions, onSuccess: () => queryClient.invalidateQueries() };
}

function ListaEquivalencias() {
  const id = useId();
  const lista = useQuery(equivalenciasListarOptions());
  const borrado = useMutation(useBorrado(equivalenciasBorrarMutation()));

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="font-semibold text-primary">
        Equivalencias de TIP
      </h2>
      <p className="text-sm text-muted">
        Cada una dice que un TIP erróneo del Excel es el de un Agente. Se aplican solas en cada
        importación.
      </p>
      {lista.isLoading ? (
        <p className="text-sm text-muted">Cargando…</p>
      ) : lista.isError ? (
        <p className="text-sm text-danger">No se han podido cargar las Equivalencias.</p>
      ) : !lista.data?.length ? (
        <p className="text-sm text-muted">No hay ninguna Equivalencia de TIP.</p>
      ) : (
        <Tabla cabeceras={["TIP erróneo", "TIP correcto", "Agente", ""]}>
          {lista.data.map((e: EquivalenciaTipDto) => (
            <tr key={e.tipErroneo}>
              <td className="px-4 py-2">{e.tipErroneo}</td>
              <td className="px-4 py-2 font-medium">{e.tipCorrecto}</td>
              <td className="px-4 py-2">
                {[e.apellidos, e.nombre].filter(Boolean).join(", ") || "—"}
              </td>
              <td className="px-4 py-2 text-right">
                <Button
                  variant="secondary"
                  aria-label={`Borrar la Equivalencia ${e.tipErroneo} → ${e.tipCorrecto}`}
                  disabled={borrado.isPending}
                  onClick={() => borrado.mutate({ path: { tipErroneo: e.tipErroneo } })}
                >
                  Borrar
                </Button>
              </td>
            </tr>
          ))}
        </Tabla>
      )}
      {borrado.isError && <p className="text-sm text-danger">No se ha podido borrar.</p>}
    </section>
  );
}

function ListaRevisados() {
  const id = useId();
  const lista = useQuery(equivalenciasListarRevisadosOptions());
  const borrado = useMutation(useBorrado(equivalenciasBorrarRevisadoMutation()));

  if (!lista.data?.length) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="font-semibold text-primary">
        TIP dudosos revisados sin fusionar
      </h2>
      <p className="text-sm text-muted">Casos que ya decidiste y que no se vuelven a preguntar.</p>
      <Tabla cabeceras={["Caso", "Decisión", ""]}>
        {lista.data.map((r: TipDudosoRevisadoDto) => (
          <tr key={r.id}>
            <td className="px-4 py-2">
              {r.tipA} {r.nombreA} / {r.tipB} {r.nombreB}
            </td>
            <td className="px-4 py-2">
              {r.decision === "DISTINTOS" ? "Son Agentes distintos" : "Es el mismo Agente"}
            </td>
            <td className="px-4 py-2 text-right">
              <Button
                variant="secondary"
                aria-label={`Volver a preguntar ${r.tipA} / ${r.tipB}`}
                disabled={borrado.isPending}
                onClick={() => borrado.mutate({ path: { id: r.id } })}
              >
                Volver a preguntar
              </Button>
            </td>
          </tr>
        ))}
      </Tabla>
    </section>
  );
}

function Tabla({ cabeceras, children }: { cabeceras: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-card border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-xs text-muted">
          <tr>
            {cabeceras.map((c, i) => (
              <th key={i} className="px-4 py-2 font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}
