import { sesionesEliminarMutation, type SesionDeFichaDto } from "@patio-tiro/api-types";
import { ConfirmDialog } from "@patio-tiro/ui";
import { useCorreccion } from "../hooks/use-correccion";
import { fechaCorta, nombreDePractica } from "../utils/formato";
import { mensajeDeError } from "../utils/mensaje-de-error";

/** Pide confirmación y elimina la Sesión: pasa a «Sesiones eliminadas». */
export function EliminarSesion({
  tip,
  sesion,
  onClose,
}: {
  tip: string;
  sesion: SesionDeFichaDto;
  onClose: () => void;
}) {
  const eliminar = useCorreccion(sesionesEliminarMutation(), onClose);
  return (
    <ConfirmDialog
      title="¿Eliminar la Sesión?"
      confirmLabel="Eliminar"
      pending={eliminar.isPending}
      error={eliminar.isError ? mensajeDeError(eliminar.error, "No se ha podido eliminar.") : null}
      onConfirm={() => eliminar.mutate({ path: { tip, id: sesion.id } })}
      onCancel={onClose}
    >
      <p>
        <strong>
          {nombreDePractica(sesion.practica)} del {fechaCorta(sesion.fecha)}
        </strong>{" "}
        en {sesion.unidad.nombre}.
      </p>
      <p className="mt-2 text-muted">
        No volverá a entrar en las importaciones aunque siga en el Excel, hasta que la recuperes
        desde «Sesiones eliminadas».
      </p>
    </ConfirmDialog>
  );
}
