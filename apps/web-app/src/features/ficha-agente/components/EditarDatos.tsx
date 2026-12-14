import { agentesEditarDatosMutation, type FichaAgenteDto } from "@patio-tiro/api-types";
import { Button, Dialog, Input, Label } from "@patio-tiro/ui";
import { useId, useState, type FormEvent } from "react";
import { useCorreccion } from "../hooks/use-correccion";
import { mensajeDeError } from "../utils/mensaje-de-error";

interface Props {
  agente: FichaAgenteDto;
  onClose: () => void;
}

/** Se guardan recortados y en mayúsculas, como vienen en el Excel. */
const enMayusculas = (texto: string) => texto.trim().toLocaleUpperCase("es");

/**
 * «Editar datos»: corrige a mano apellidos, nombre y Empleo. La corrección manda sobre el Excel
 * hasta que se vuelve a su valor. El TIP no se edita aquí: se corrige con una Equivalencia.
 */
export function EditarDatos({ agente, onClose }: Props) {
  const ids = { apellidos: useId(), nombre: useId(), empleo: useId() };
  const [datos, setDatos] = useState({
    apellidos: agente.apellidos,
    nombre: agente.nombre,
    empleo: agente.empleo,
  });
  const guardar = useCorreccion(agentesEditarDatosMutation(), onClose);

  const errores = {
    apellidos: datos.apellidos.trim() ? null : "Los apellidos no pueden quedar vacíos.",
    nombre: datos.nombre.trim() ? null : "El nombre no puede quedar vacío.",
  };
  const valido = !errores.apellidos && !errores.nombre;

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!valido) return;
    // Solo se manda lo que la persona ha cambiado: un campo sin tocar no queda «editado».
    const cambiados = {
      ...(datos.apellidos.trim() !== agente.apellidos && {
        apellidos: enMayusculas(datos.apellidos),
      }),
      ...(datos.nombre.trim() !== agente.nombre && { nombre: enMayusculas(datos.nombre) }),
      ...(datos.empleo.trim() !== agente.empleo && { empleo: datos.empleo.trim() }),
    };
    if (Object.keys(cambiados).length === 0) return onClose();
    guardar.mutate({ path: { tip: agente.tip }, body: cambiados });
  }

  const campo = (nombre: keyof typeof datos, etiqueta: string, error?: string | null) => (
    <div className="flex flex-col gap-1">
      <Label htmlFor={ids[nombre]}>{etiqueta}</Label>
      <Input
        id={ids[nombre]}
        value={datos[nombre]}
        aria-invalid={error ? true : undefined}
        onChange={(e) => setDatos((d) => ({ ...d, [nombre]: e.target.value }))}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );

  return (
    <Dialog title="Editar datos" onClose={onClose}>
      <form onSubmit={enviar} className="flex flex-col gap-3">
        <p className="text-sm text-muted">
          Un dato corregido aquí manda sobre el Excel: las importaciones siguientes no lo cambian
          hasta que vuelvas al valor del Excel. El TIP {agente.tip} no se edita.
        </p>
        {campo("apellidos", "Apellidos", errores.apellidos)}
        {campo("nombre", "Nombre", errores.nombre)}
        {campo("empleo", "Empleo")}
        {guardar.isError && (
          <p role="alert" className="text-sm text-danger">
            {mensajeDeError(guardar.error, "No se han podido guardar los datos.")}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={guardar.isPending}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!valido || guardar.isPending}>
            Guardar
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
