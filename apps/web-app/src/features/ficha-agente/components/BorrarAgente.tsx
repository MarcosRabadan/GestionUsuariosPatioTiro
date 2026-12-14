import { agentesBorradosBorrarMutation, type FichaAgenteDto } from "@patio-tiro/api-types";
import { Button, ConfirmDialog } from "@patio-tiro/ui";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCorreccion } from "../hooks/use-correccion";
import { mensajeDeError } from "../utils/mensaje-de-error";

/**
 * «Borrar Agente», con una confirmación que dice cuántas Sesiones tiene. Al borrarlo ya no
 * existe, así que se vuelve a la lista. Se recupera desde la página Unidades.
 */
export function BorrarAgente({ agente }: { agente: FichaAgenteDto }) {
  const [abierto, setAbierto] = useState(false);
  const navigate = useNavigate();
  const borrar = useCorreccion(agentesBorradosBorrarMutation(), () => navigate("/"));
  const sesiones = agente.actividades.reduce((total, g) => total + g.sesiones.length, 0);

  return (
    <>
      <Button variant="ghost" className="text-danger" onClick={() => setAbierto(true)}>
        Borrar Agente
      </Button>
      {abierto && (
        <ConfirmDialog
          title="¿Borrar al Agente?"
          confirmLabel="Borrar"
          pending={borrar.isPending}
          error={borrar.isError ? mensajeDeError(borrar.error, "No se ha podido borrar.") : null}
          onConfirm={() => borrar.mutate({ path: { tip: agente.tip } })}
          onCancel={() => setAbierto(false)}
        >
          <p>
            <strong>
              {agente.apellidos}, {agente.nombre}
            </strong>{" "}
            ({agente.tip}).{" "}
            {sesiones === 0
              ? "No tiene Sesiones."
              : sesiones === 1
                ? "Tiene 1 Sesión."
                : `Tiene ${sesiones} Sesiones.`}
          </p>
          <p className="mt-2 text-muted">
            Desaparecerá de todas las listas, cifras y exportaciones, y las importaciones siguientes
            no lo volverán a meter. Para quien está pero no tiene que hacer las prácticas, usa una
            Baja. Puedes recuperarlo desde la página Unidades.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
