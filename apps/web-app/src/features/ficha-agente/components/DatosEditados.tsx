import {
  agentesVolverAlExcelMutation,
  type CampoEditableDeAgente,
  type DatoEditadoDto,
} from "@patio-tiro/api-types";
import { Button } from "@patio-tiro/ui";
import { useId } from "react";
import { useCorreccion } from "../hooks/use-correccion";

const NOMBRE_DE_CAMPO: Record<CampoEditableDeAgente, { nombre: string; con: string }> = {
  apellidos: { nombre: "Apellidos", con: "los apellidos" },
  nombre: { nombre: "Nombre", con: "el nombre" },
  empleo: { nombre: "Empleo", con: "el Empleo" },
};

/**
 * Datos del Agente corregidos a mano: cada uno marcado «editado», con su valor del Excel y el
 * botón para volver a él. Sin correcciones no se pinta.
 */
export function DatosEditados({ tip, datos }: { tip: string; datos: DatoEditadoDto[] }) {
  const id = useId();
  const vuelta = useCorreccion(agentesVolverAlExcelMutation());
  if (datos.length === 0) return null;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <h2 id={id} className="text-sm font-semibold text-primary">
        Datos corregidos a mano
      </h2>
      <ul className="flex flex-col gap-1 text-sm">
        {datos.map(({ campo, excel }) => (
          <li key={campo} className="flex flex-wrap items-center gap-2">
            <span className="text-muted">{NOMBRE_DE_CAMPO[campo].nombre}</span>
            <span className="rounded-control bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
              editado
            </span>
            <span className="text-xs text-muted">Excel: {excel || "—"}</span>
            <Button
              variant="ghost"
              disabled={vuelta.isPending}
              aria-label={`Volver al valor del Excel en ${NOMBRE_DE_CAMPO[campo].con}`}
              onClick={() => vuelta.mutate({ path: { tip, campo } })}
              className="h-8 px-2 text-xs"
            >
              Volver al valor del Excel
            </Button>
          </li>
        ))}
      </ul>
      {vuelta.isError && <p className="text-xs text-danger">No se ha podido deshacer.</p>}
    </section>
  );
}
