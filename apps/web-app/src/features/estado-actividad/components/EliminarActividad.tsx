import { actividadesEliminarMutation, type ActividadDto } from "@patio-tiro/api-types";
import { Button, ConfirmDialog } from "@patio-tiro/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

/**
 * «Eliminar Actividad»: borra todas sus Sesiones (también las manuales), sus Convocatorias y los
 * Agentes que se quedan sin Sesiones, para volver a importar un Excel completo. Pide confirmación.
 */
export function EliminarActividad({
  actividad,
  onEliminada,
}: {
  actividad: ActividadDto;
  /** Recibe el resumen de lo borrado, para enseñarlo aunque la Actividad ya no exista. */
  onEliminada: (resumen: string) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const queryClient = useQueryClient();
  const eliminar = useMutation({
    ...actividadesEliminarMutation(),
    onSuccess: async (borrado) => {
      setAbierto(false);
      onEliminada(
        `${actividad.nombre} eliminada: ${borrado.sesiones} Sesiones, ` +
          `${borrado.convocatorias} Convocatorias y ${borrado.agentes} Agentes sin Sesiones.`,
      );
      // Cambian las Actividades, sus estados, las fichas y los totales: se recarga todo.
      await queryClient.invalidateQueries();
    },
  });

  return (
    <div>
      <Button
        variant="ghost"
        className="text-danger"
        onClick={() => {
          eliminar.reset();
          setAbierto(true);
        }}
      >
        Eliminar Actividad
      </Button>
      {abierto && (
        <ConfirmDialog
          title={`¿Eliminar la ${actividad.nombre}?`}
          confirmLabel="Eliminar"
          pending={eliminar.isPending}
          error={eliminar.isError ? "No se ha podido eliminar la Actividad." : null}
          onConfirm={() =>
            eliminar.mutate({ path: { anio: actividad.anio, numero: actividad.numero } })
          }
          onCancel={() => setAbierto(false)}
        >
          <p>
            Se borrarán <strong>todas sus Sesiones</strong>, también las añadidas a mano, sus
            Convocatorias y los Agentes que se queden sin ninguna Sesión: también los Agentes
            manuales que solo estaban en ella.
          </p>
          <p className="mt-2 text-muted">
            No se puede deshacer. Úsalo si el Excel estaba incompleto y luego vuelve a importar el
            Excel completo. Las Bajas, las Equivalencias de TIP y las Unidades no se tocan.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
