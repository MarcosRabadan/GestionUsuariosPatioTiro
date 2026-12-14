import { importacionesUltimaOptions } from "@patio-tiro/api-types";
import { useQuery } from "@tanstack/react-query";
import { fechaYHora } from "../utils/formato";

/** Fecha y fichero de la última importación confirmada. */
export function UltimaImportacion() {
  const { data } = useQuery(importacionesUltimaOptions());
  if (!data) return null;
  const { importacion } = data;
  return (
    <p className="text-sm text-muted">
      {importacion
        ? `Última importación: ${fechaYHora(importacion.fecha)} · ${importacion.nombreFichero}`
        : "Todavía no se ha importado ningún Excel."}
    </p>
  );
}
