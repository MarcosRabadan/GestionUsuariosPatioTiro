import {
  sesionesAnadirMutation,
  sesionesModificarMutation,
  unidadesListarOptions,
  type Practica,
  type SesionDeFichaDto,
  type SesionManualDto,
} from "@patio-tiro/api-types";
import { Button, Dialog, Input, Label } from "@patio-tiro/ui";
import { useQuery } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { useCorreccion } from "../hooks/use-correccion";
import { nombreDePractica } from "../utils/formato";
import { mensajeDeError } from "../utils/mensaje-de-error";

const PRACTICAS: Practica[] = ["TIRO", "PATIO", "EXTENSIBLE"];

const SELECT =
  "h-10 w-full rounded-control border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary";

interface Props {
  tip: string;
  /** La Sesión que se modifica; sin ella, se añade una Sesión manual. */
  sesion?: SesionDeFichaDto;
  /** Unidad que se propone al añadir: la actual del Agente. */
  unidadPorDefecto?: string;
  onClose: () => void;
}

/** Diálogo para añadir una Sesión manual o modificar una Sesión: Práctica, fecha y Unidad. */
export function FormularioSesion({ tip, sesion, unidadPorDefecto, onClose }: Props) {
  const ids = { practica: useId(), fecha: useId(), unidad: useId() };
  const unidades = useQuery(unidadesListarOptions());
  const [datos, setDatos] = useState<SesionManualDto>({
    practica: sesion?.practica ?? "TIRO",
    fecha: sesion?.fecha ?? "",
    unidad: sesion?.unidad.codigo ?? unidadPorDefecto ?? "",
  });

  const anadir = useCorreccion(sesionesAnadirMutation(), onClose);
  const modificar = useCorreccion(sesionesModificarMutation(), onClose);
  const mutacion = sesion ? modificar : anadir;

  function enviar(event: FormEvent) {
    event.preventDefault();
    if (sesion) modificar.mutate({ path: { tip, id: sesion.id }, body: datos });
    else anadir.mutate({ path: { tip }, body: datos });
  }

  const cambiar = (campo: keyof SesionManualDto) => (valor: string) =>
    setDatos((d) => ({ ...d, [campo]: valor }));

  return (
    <Dialog title={sesion ? "Modificar la Sesión" : "Añadir Sesión"} onClose={onClose}>
      <form onSubmit={enviar} className="flex flex-col gap-3">
        {sesion?.origen === "EXCEL" && (
          <p className="text-sm text-muted">
            Viene del Excel: al guardar se elimina la original y se añade la corregida como Sesión
            manual.
          </p>
        )}
        {!sesion && (
          <p className="text-sm text-muted">
            Es una Sesión manual: ninguna importación la toca. Si el Excel trae después la misma,
            queda una sola.
          </p>
        )}
        <div className="flex flex-col gap-1">
          <Label htmlFor={ids.practica}>Práctica</Label>
          <select
            id={ids.practica}
            className={SELECT}
            value={datos.practica}
            onChange={(e) => cambiar("practica")(e.target.value)}
          >
            {PRACTICAS.map((p) => (
              <option key={p} value={p}>
                {nombreDePractica(p)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor={ids.fecha}>Fecha</Label>
          <Input
            id={ids.fecha}
            type="date"
            value={datos.fecha}
            onChange={(e) => cambiar("fecha")(e.target.value)}
          />
          <p className="text-xs text-muted">En julio y agosto no hay Actividad.</p>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor={ids.unidad}>Unidad</Label>
          <select
            id={ids.unidad}
            className={SELECT}
            value={datos.unidad}
            onChange={(e) => cambiar("unidad")(e.target.value)}
          >
            {!unidades.data?.some((u) => u.codigo === datos.unidad) && (
              <option value={datos.unidad}>{datos.unidad || "—"}</option>
            )}
            {unidades.data?.map((u) => (
              <option key={u.codigo} value={u.codigo}>
                {u.nombre}
              </option>
            ))}
          </select>
        </div>
        {mutacion.isError && (
          <p role="alert" className="text-sm text-danger">
            {mensajeDeError(mutacion.error, "No se ha podido guardar la Sesión.")}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={mutacion.isPending}>
            Cancelar
          </Button>
          <Button type="submit" disabled={mutacion.isPending || !datos.fecha || !datos.unidad}>
            {sesion ? "Guardar" : "Añadir"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
