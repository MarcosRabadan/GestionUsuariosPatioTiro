import { sesionesRecuperarMutation, type SesionEliminadaDto } from "@patio-tiro/api-types";
import { Button } from "@patio-tiro/ui";
import { useId } from "react";
import { useCorreccion } from "../hooks/use-correccion";
import { fechaCorta, nombreDePractica } from "../utils/formato";
import { mensajeDeError } from "../utils/mensaje-de-error";

/** Sesiones que la persona ha eliminado, con «Recuperar». Si no hay ninguna, no se pinta. */
export function SesionesEliminadas({
  tip,
  sesiones,
}: {
  tip: string;
  sesiones: SesionEliminadaDto[];
}) {
  const id = useId();
  const recuperar = useCorreccion(sesionesRecuperarMutation());
  if (sesiones.length === 0) return null;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="font-semibold text-primary">
        Sesiones eliminadas
      </h2>
      <p className="text-sm text-muted">
        Las importaciones no las vuelven a meter aunque sigan en el Excel. Al recuperar una, vuelve
        a estar.
      </p>
      <div className="overflow-x-auto rounded-card border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-xs text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">Fecha</th>
              <th className="px-4 py-2 font-medium">Práctica</th>
              <th className="px-4 py-2 font-medium">Unidad</th>
              <th className="px-4 py-2 font-medium">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sesiones.map((s) => (
              <tr key={s.id} className="text-muted">
                <td className="px-4 py-2">{fechaCorta(s.fecha)}</td>
                <td className="px-4 py-2">{nombreDePractica(s.practica)}</td>
                <td className="px-4 py-2">{s.unidad.nombre}</td>
                <td className="px-4 py-2 text-right">
                  <Button
                    variant="secondary"
                    className="h-8 px-3"
                    aria-label={`Recuperar la Sesión de ${nombreDePractica(s.practica)} del ${fechaCorta(s.fecha)}`}
                    disabled={recuperar.isPending}
                    onClick={() => recuperar.mutate({ path: { tip, id: s.id } })}
                  >
                    Recuperar
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {recuperar.isError && (
        <p role="alert" className="text-sm text-danger">
          {mensajeDeError(recuperar.error, "No se ha podido recuperar.")}
        </p>
      )}
    </section>
  );
}
