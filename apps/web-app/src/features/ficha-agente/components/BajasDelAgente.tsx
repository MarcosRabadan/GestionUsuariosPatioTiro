import { bajasBorrarMutation, bajasListarOptions, type BajaDto } from "@patio-tiro/api-types";
import { Button, ConfirmDialog } from "@patio-tiro/ui";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useCorreccion } from "../hooks/use-correccion";
import { fechaCorta } from "../utils/formato";
import { mensajeDeError } from "../utils/mensaje-de-error";
import { FormularioBaja } from "./FormularioBaja";

type Edicion = { tipo: "anadir" } | { tipo: "modificar" | "quitar"; baja: BajaDto };

/** «del 01/10/2026 al 30/11/2026» o «desde el 01/10/2026, sin fecha de fin». */
export function textoDeBaja({ desde, hasta }: Pick<BajaDto, "desde" | "hasta">): string {
  return hasta
    ? `del ${fechaCorta(desde)} al ${fechaCorta(hasta)}`
    : `desde el ${fechaCorta(desde)}, sin fecha de fin`;
}

/**
 * Bajas del Agente: añadir, modificar y quitar. En las Actividades que se solapan con una Baja no
 * es Pendiente ni Sin Sesiones, y no cuenta en las cifras.
 */
export function BajasDelAgente({ tip }: { tip: string }) {
  const id = useId();
  const bajas = useQuery(bajasListarOptions({ path: { tip } }));
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const cerrar = () => setEdicion(null);
  const quitar = useCorreccion(bajasBorrarMutation(), cerrar);

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 id={id} className="font-semibold text-primary">
          Bajas
        </h2>
        <Button variant="secondary" onClick={() => setEdicion({ tipo: "anadir" })}>
          Añadir Baja
        </Button>
      </div>
      <p className="text-sm text-muted">
        En las Actividades con las que se solapa una Baja, el Agente sale «De baja»: no es Pendiente
        ni Sin Sesiones, y no cuenta en las cifras frente a Presentes. Las importaciones no las
        tocan.
      </p>
      {bajas.isLoading && <p className="text-sm text-muted">Cargando…</p>}
      {bajas.isError && <p className="text-sm text-danger">No se pueden cargar las Bajas.</p>}
      {bajas.data?.length === 0 && <p className="text-sm text-muted">No tiene Bajas.</p>}
      {!!bajas.data?.length && (
        <ul className="flex flex-col divide-y divide-border rounded-card border border-border">
          {bajas.data.map((baja) => (
            <li
              key={baja.id}
              className="flex flex-col gap-2 px-4 py-2 text-sm sm:flex-row sm:items-center"
            >
              <span className="flex-1">De baja {textoDeBaja(baja)}</span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  className="h-8 px-3"
                  aria-label={`Modificar la Baja ${textoDeBaja(baja)}`}
                  onClick={() => setEdicion({ tipo: "modificar", baja })}
                >
                  Modificar
                </Button>
                <Button
                  variant="secondary"
                  className="h-8 px-3"
                  aria-label={`Quitar la Baja ${textoDeBaja(baja)}`}
                  onClick={() => setEdicion({ tipo: "quitar", baja })}
                >
                  Quitar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {edicion?.tipo === "anadir" && <FormularioBaja tip={tip} onClose={cerrar} />}
      {edicion?.tipo === "modificar" && (
        <FormularioBaja tip={tip} baja={edicion.baja} onClose={cerrar} />
      )}
      {edicion?.tipo === "quitar" && (
        <ConfirmDialog
          title="Quitar la Baja"
          confirmLabel="Quitar"
          pending={quitar.isPending}
          error={quitar.isError ? mensajeDeError(quitar.error, "No se ha podido quitar.") : null}
          onConfirm={() => quitar.mutate({ path: { id: edicion.baja.id } })}
          onCancel={cerrar}
        >
          Se quita la Baja {textoDeBaja(edicion.baja)}. En esas Actividades el Agente vuelve a
          contar como cualquier otro.
        </ConfirmDialog>
      )}
    </section>
  );
}
