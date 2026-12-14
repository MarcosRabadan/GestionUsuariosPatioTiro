import type { TotalUnidadDto } from "@patio-tiro/api-types";

interface TotalesUnidadesProps {
  totales: TotalUnidadDto[];
}

/**
 * Por Unidad, cuántos Agentes cumplen en la Actividad frente a sus Presentes y su Catálogo
 * (los de la tabla del último Cuadrante). No depende de los filtros de la lista.
 */
export function TotalesUnidades({ totales }: TotalesUnidadesProps) {
  if (totales.length === 0) return null;
  return (
    <div className="overflow-x-auto rounded-card border border-border">
      <table className="w-full text-sm">
        <caption className="bg-surface px-4 py-2 text-left font-medium text-primary">
          Totales por Unidad
        </caption>
        <thead>
          <tr className="border-b border-border text-xs text-muted">
            <th scope="col" className="px-4 py-2 text-left font-medium">
              Unidad
            </th>
            <th scope="col" className="px-4 py-2 text-right font-medium">
              Cumplen
            </th>
            <th scope="col" className="px-4 py-2 text-right font-medium">
              Presentes
            </th>
            <th scope="col" className="px-4 py-2 text-right font-medium">
              Catálogo
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {totales.map((t) => (
            <tr key={t.unidad.codigo}>
              <th scope="row" className="px-4 py-2 text-left font-medium">
                {t.unidad.nombre}
              </th>
              <td className="px-4 py-2 text-right font-semibold text-primary">{t.cumplen}</td>
              <td className="px-4 py-2 text-right">{t.presentes ?? "—"}</td>
              <td className="px-4 py-2 text-right">{t.catalogo ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
