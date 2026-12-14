import { bajasCrearMutation, bajasModificarMutation, type BajaDto } from "@patio-tiro/api-types";
import { Button, Dialog, Input, Label } from "@patio-tiro/ui";
import { useId, useState, type FormEvent } from "react";
import { useCorreccion } from "../hooks/use-correccion";
import { mensajeDeError } from "../utils/mensaje-de-error";

interface Props {
  tip: string;
  /** La Baja que se modifica; sin ella, se añade una. */
  baja?: BajaDto;
  onClose: () => void;
}

/** Diálogo para añadir o modificar una Baja: fecha desde y fecha hasta opcional. */
export function FormularioBaja({ tip, baja, onClose }: Props) {
  const ids = { desde: useId(), hasta: useId() };
  const [desde, setDesde] = useState(baja?.desde ?? "");
  const [hasta, setHasta] = useState(baja?.hasta ?? "");

  const crear = useCorreccion(bajasCrearMutation(), onClose);
  const modificar = useCorreccion(bajasModificarMutation(), onClose);
  const mutacion = baja ? modificar : crear;

  function enviar(event: FormEvent) {
    event.preventDefault();
    const body = { desde, hasta: hasta || null };
    if (baja) modificar.mutate({ path: { id: baja.id }, body });
    else crear.mutate({ path: { tip }, body });
  }

  return (
    <Dialog title={baja ? "Modificar la Baja" : "Añadir Baja"} onClose={onClose}>
      <form onSubmit={enviar} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor={ids.desde}>Desde</Label>
          <Input
            id={ids.desde}
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor={ids.hasta}>Hasta (opcional)</Label>
          <Input
            id={ids.hasta}
            type="date"
            value={hasta}
            min={desde || undefined}
            onChange={(e) => setHasta(e.target.value)}
          />
          <p className="text-xs text-muted">Déjala vacía si no se sabe cuándo acaba.</p>
        </div>
        {mutacion.isError && (
          <p role="alert" className="text-sm text-danger">
            {mensajeDeError(mutacion.error, "No se ha podido guardar la Baja.")}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={mutacion.isPending}>
            Cancelar
          </Button>
          <Button type="submit" disabled={mutacion.isPending || !desde}>
            {baja ? "Guardar" : "Añadir"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
