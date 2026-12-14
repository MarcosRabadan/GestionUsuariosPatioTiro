import type { AvisoImportacionDto } from "@patio-tiro/api-types";
import { useId } from "react";

/** Filas del Excel que no se han tenido en cuenta, con su pestaña y su fila para buscarlas. */
export function AvisosImportacion({ avisos }: { avisos: AvisoImportacionDto[] }) {
  const id = useId();
  if (avisos.length === 0) {
    return <p className="text-success">Todas las filas se han entendido.</p>;
  }
  return (
    <div className="flex flex-col gap-1">
      <p id={id} className="font-medium">
        {avisos.length === 1 ? "1 aviso" : `${avisos.length} avisos`}: filas que no se tendrán en
        cuenta
      </p>
      <ul
        aria-labelledby={id}
        className="flex max-h-64 flex-col divide-y divide-border overflow-y-auto rounded-control border border-accent bg-background"
      >
        {avisos.map((aviso) => (
          <li key={`${aviso.pestana}-${aviso.fila}`} className="px-3 py-2">
            <span className="font-medium">
              {aviso.pestana}, fila {aviso.fila}
            </span>
            <span className="text-muted">: {aviso.motivo}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
