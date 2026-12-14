import {
  agentesBorradosListarOptions,
  agentesBorradosRecuperarMutation,
  type AgenteBorradoDto,
} from "@patio-tiro/api-types";
import { Button } from "@patio-tiro/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId } from "react";
import { diaDe } from "../utils/fechas";

/**
 * Agentes que la persona ha borrado, con «Recuperar»: vuelve con las Sesiones del último Excel
 * importado y con sus Sesiones manuales.
 */
export function AgentesBorrados() {
  const id = useId();
  const queryClient = useQueryClient();
  const lista = useQuery(agentesBorradosListarOptions());
  const recuperar = useMutation({
    ...agentesBorradosRecuperarMutation(),
    // Vuelve a estar en las listas, las cifras y las exportaciones: se recarga todo.
    onSuccess: () => queryClient.invalidateQueries(),
  });

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="font-semibold text-primary">
        Agentes borrados
      </h2>
      <p className="text-sm text-muted">
        No salen en ninguna lista y las importaciones ignoran sus filas. Al recuperar uno, vuelve
        con sus Sesiones del último Excel importado.
      </p>
      {lista.isLoading ? (
        <p className="text-sm text-muted">Cargando…</p>
      ) : lista.isError ? (
        <p className="text-sm text-danger">No se han podido cargar los Agentes borrados.</p>
      ) : !lista.data?.length ? (
        <p className="text-sm text-muted">No hay ningún Agente borrado.</p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-xs text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Agente</th>
                <th className="px-4 py-2 font-medium">TIP</th>
                <th className="px-4 py-2 font-medium">Sesiones</th>
                <th className="px-4 py-2 font-medium">Borrado el</th>
                <th className="px-4 py-2 font-medium">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {lista.data.map((agente: AgenteBorradoDto) => {
                const nombre = `${agente.apellidos}, ${agente.nombre}`;
                return (
                  <tr key={agente.tip}>
                    <th scope="row" className="px-4 py-2 font-medium">
                      {nombre}
                    </th>
                    <td className="px-4 py-2">{agente.tip}</td>
                    <td className="px-4 py-2">{agente.sesiones}</td>
                    <td className="px-4 py-2">{diaDe(agente.borrado)}</td>
                    <td className="px-4 py-2 text-right">
                      <Button
                        variant="secondary"
                        className="h-8 px-3"
                        aria-label={`Recuperar a ${nombre}`}
                        disabled={recuperar.isPending}
                        onClick={() => recuperar.mutate({ path: { tip: agente.tip } })}
                      >
                        Recuperar
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {recuperar.isError && (
        <p role="alert" className="text-sm text-danger">
          No se ha podido recuperar al Agente.
        </p>
      )}
    </section>
  );
}
