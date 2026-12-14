import type { ActividadDto } from "@patio-tiro/api-types";
import { urlDePendientesXlsx } from "../utils/exportar";

interface ExportarPendientesProps {
  actividad: ActividadDto;
  /** Código de la Unidad del filtro, o `""` para todas. */
  unidad: string;
}

/** Descarga el Excel con los Pendientes de la Actividad, para enviarlo a cada Unidad. */
export function ExportarPendientes({ actividad, unidad }: ExportarPendientesProps) {
  return (
    <a
      href={urlDePendientesXlsx({ anio: actividad.anio, numero: actividad.numero }, unidad)}
      download
      className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-control border border-border bg-background px-4 text-sm font-medium transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      Exportar Pendientes a Excel
    </a>
  );
}
