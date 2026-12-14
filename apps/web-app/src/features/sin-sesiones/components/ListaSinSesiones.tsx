import type { AgenteSinSesionesDto } from "@patio-tiro/api-types";
import { Button } from "@patio-tiro/ui";
import { useId } from "react";
import { Link } from "react-router-dom";
import { formatearFecha } from "../utils/fechas";

interface ListaSinSesionesProps {
  agentes: AgenteSinSesionesDto[];
  /** Aviso cuando la lista está vacía. */
  vacia: string;
  /** Botón de cada fila («Dar de baja»). Sin él, la fila solo enlaza a la ficha. */
  accion?: { texto: string; deshabilitada: boolean; onAccion: (tip: string) => void };
}

/** Agentes Sin Sesiones (o de baja): su Unidad, su última Sesión y, si hay, una acción. */
export function ListaSinSesiones({ agentes, vacia, accion }: ListaSinSesionesProps) {
  if (agentes.length === 0) return <p className="text-sm text-muted">{vacia}</p>;
  return (
    <ul className="flex flex-col divide-y divide-border rounded-card border border-border">
      {agentes.map((agente) => (
        <FilaSinSesiones key={agente.tip} agente={agente} accion={accion} />
      ))}
    </ul>
  );
}

function FilaSinSesiones({
  agente,
  accion,
}: {
  agente: AgenteSinSesionesDto;
  accion?: ListaSinSesionesProps["accion"];
}) {
  const id = useId();
  return (
    <li aria-labelledby={id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
      <div className="flex-1">
        <p id={id} className="font-medium">
          <Link to={`/agentes/${agente.tip}`} className="hover:text-primary hover:underline">
            {agente.apellidos}, {agente.nombre}
          </Link>
        </p>
        <p className="text-xs text-muted">
          {agente.empleo} · {agente.unidad.nombre} · TIP {agente.tip}
        </p>
        <p className="text-xs text-muted">
          Última Sesión el {formatearFecha(agente.ultimaSesion)} ({agente.ultimaActividad.nombre})
        </p>
      </div>
      {accion && (
        <Button
          variant="secondary"
          disabled={accion.deshabilitada}
          onClick={() => accion.onAccion(agente.tip)}
          className="h-9"
        >
          {accion.texto}
        </Button>
      )}
    </li>
  );
}
