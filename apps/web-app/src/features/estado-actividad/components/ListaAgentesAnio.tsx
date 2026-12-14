import type { AgenteDelAnioDto, EnActividadDto, SituacionEnActividad } from "@patio-tiro/api-types";
import { cn } from "@patio-tiro/ui";
import { Link } from "react-router-dom";
import { textoEnActividad } from "../utils/total-anio";

interface ListaAgentesAnioProps {
  agentes: AgenteDelAnioDto[];
  /** Si la lista llega filtrada: cambia el aviso cuando está vacía. */
  hayFiltros?: boolean;
}

const ESTILO: Record<SituacionEnActividad, string> = {
  CUMPLE: "bg-success text-primary-foreground",
  PENDIENTE: "bg-danger text-primary-foreground",
  DE_BAJA: "bg-muted text-primary-foreground",
  SIN_SESIONES: "text-muted",
};

/** Agentes del Año de Actividades, con una columna por Actividad: cómo quedó en cada una. */
export function ListaAgentesAnio({ agentes, hayFiltros = false }: ListaAgentesAnioProps) {
  if (agentes.length === 0) {
    return (
      <p className="text-sm text-muted">
        {hayFiltros ? "Ningún Agente cumple los filtros." : "No hay Sesiones en este año."}
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-card border border-border">
      <table aria-label="Agentes" className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted">
            <th scope="col" className="px-4 py-2 text-left font-medium">
              Agente
            </th>
            <th scope="col" className="px-4 py-2 text-left font-medium">
              1ª Actividad
            </th>
            <th scope="col" className="px-4 py-2 text-left font-medium">
              2ª Actividad
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {agentes.map((agente) => (
            <tr key={agente.tip}>
              <td className="px-4 py-2">
                <p className="font-medium">
                  <Link
                    to={`/agentes/${agente.tip}`}
                    className="hover:text-primary hover:underline"
                  >
                    {agente.apellidos}, {agente.nombre}
                  </Link>
                </p>
                <p className="text-xs text-muted">
                  {agente.empleo} · {agente.unidad.nombre} · TIP {agente.tip}
                </p>
              </td>
              <td className="px-4 py-2">
                <Situacion en={agente.primera} />
              </td>
              <td className="px-4 py-2">
                <Situacion en={agente.segunda} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Situacion({ en }: { en: EnActividadDto }) {
  return (
    <span className={cn("rounded-control px-2 py-0.5 text-xs font-medium", ESTILO[en.situacion])}>
      {textoEnActividad(en)}
    </span>
  );
}
