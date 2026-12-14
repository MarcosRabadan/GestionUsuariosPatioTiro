import type { EstadoAgenteDto } from "@patio-tiro/api-types";
import { cn } from "@patio-tiro/ui";
import { useId } from "react";
import { Link } from "react-router-dom";
import {
  esPendiente,
  textoDeConvocadoAExtensible,
  textoDeConvocatoria,
  textoDeCumplimiento,
} from "../utils/cumplimiento";
import { formatearFecha } from "../utils/fechas";

interface ListaAgentesProps {
  agentes: EstadoAgenteDto[];
  /** Si la lista llega filtrada: cambia el aviso cuando está vacía. */
  hayFiltros?: boolean;
  /** Aviso de la lista vacía sin filtros, si no es el de la Actividad sin Sesiones. */
  textoVacia?: string;
}

/**
 * Agentes de la Actividad: si cumplen, si están de baja o qué les falta (y si están convocados a ello), una marca
 * de tiro y otra de patio, y la del Extensible si lo han hecho.
 */
export function ListaAgentes({
  agentes,
  hayFiltros = false,
  textoVacia = "No hay Sesiones en esta Actividad.",
}: ListaAgentesProps) {
  if (agentes.length === 0) {
    return (
      <p className="text-sm text-muted">
        {hayFiltros ? "Ningún Agente cumple los filtros." : textoVacia}
      </p>
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-border rounded-card border border-border">
      {agentes.map((agente) => (
        <FilaAgente key={agente.tip} agente={agente} />
      ))}
    </ul>
  );
}

function FilaAgente({ agente }: { agente: EstadoAgenteDto }) {
  const id = useId();
  const burocratico = agente.unidad.burocratica;
  const pendiente = esPendiente(agente);
  return (
    <li
      aria-labelledby={id}
      data-pendiente={pendiente || undefined}
      className={cn(
        "flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center",
        // Franja roja en el borde izquierdo de quien está Pendiente.
        pendiente && "border-l-4 border-l-danger",
      )}
    >
      <div className="flex-1">
        <p id={id} className="font-medium">
          <Link to={`/agentes/${agente.tip}`} className="hover:text-primary hover:underline">
            {agente.apellidos}, {agente.nombre}
          </Link>
        </p>
        <p className="text-xs text-muted">
          {agente.empleo} · {agente.unidad.nombre} · TIP {agente.tip}
        </p>
        <div className="mt-1 flex flex-wrap gap-2">
          <Cumplimiento agente={agente} />
          {agente.convocatorias.map((c) => (
            <span
              key={`${c.fecha}-${c.practica}`}
              className="rounded-control border border-accent px-2 py-0.5 text-xs text-foreground"
            >
              {textoDeConvocatoria(c)}
            </span>
          ))}
          <ConvocadoAExtensible fechas={agente.convocadoAExtensible} />
          {burocratico && (
            <span className="rounded-control bg-surface px-2 py-0.5 text-xs text-muted">
              Burocrático
            </span>
          )}
        </div>
      </div>
      <div className="flex gap-2">
        <MarcaPractica practica="Tiro" fecha={agente.tiro} />
        {/* Al Burocrático no se le pide patio: solo se enseña si lo ha hecho. */}
        {(!burocratico || agente.patio) && <MarcaPractica practica="Patio" fecha={agente.patio} />}
        {/* El Extensible no es obligatorio: solo se enseña si lo ha hecho. */}
        {agente.extensible && <MarcaPractica practica="Extensible" fecha={agente.extensible} />}
      </div>
    </li>
  );
}

function Cumplimiento({ agente }: { agente: EstadoAgenteDto }) {
  return (
    <span
      className={cn(
        "rounded-control px-2 py-0.5 text-xs font-medium",
        agente.deBaja
          ? "bg-muted text-primary-foreground"
          : agente.cumple
            ? "bg-success text-primary-foreground"
            : "bg-danger text-primary-foreground",
      )}
    >
      {textoDeCumplimiento(agente)}
    </span>
  );
}

/** Sus Convocatorias a Extensible, aunque cumpla: el Extensible no es obligatorio. */
function ConvocadoAExtensible({ fechas }: { fechas: string[] }) {
  return fechas.map((fecha) => (
    <span
      key={fecha}
      className="rounded-control border border-primary px-2 py-0.5 text-xs text-foreground"
    >
      {textoDeConvocadoAExtensible(fecha)}
    </span>
  ));
}

function MarcaPractica({ practica, fecha }: { practica: string; fecha: string | null }) {
  const etiqueta = fecha
    ? `${practica} hecho ${fecha.length > 7 ? "el" : "en"} ${formatearFecha(fecha)}`
    : `${practica} sin hacer`;
  return (
    <span
      role="img"
      aria-label={etiqueta}
      title={etiqueta}
      className={cn(
        "inline-flex min-w-28 items-center gap-1 rounded-control border px-2 py-1 text-xs",
        fecha ? "border-success text-success" : "border-border text-muted",
      )}
    >
      <span aria-hidden="true">{fecha ? "✓" : "—"}</span>
      <span aria-hidden="true">
        {practica}
        {fecha ? ` ${formatearFecha(fecha)}` : ""}
      </span>
    </span>
  );
}
