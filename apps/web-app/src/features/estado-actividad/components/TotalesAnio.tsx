import type { TotalDelAnioUnidadDto } from "@patio-tiro/api-types";

interface TotalesAnioProps {
  /** «Total 2026». */
  nombre: string;
  totales: TotalDelAnioUnidadDto[];
}

const COLUMNAS = ["1ª Actividad", "2ª Actividad", "Las dos", "Presentes", "Catálogo"];

/**
 * Por Unidad, cuántos Agentes cumplieron la 1ª, la 2ª y las dos Actividades del año frente a sus
 * Presentes y su Catálogo. No depende de los filtros de la lista.
 */
export function TotalesAnio({ nombre, totales }: TotalesAnioProps) {
  if (totales.length === 0) return null;
  return (
    <div className="overflow-x-auto rounded-card border border-border">
      <table className="w-full text-sm">
        <caption className="bg-surface px-4 py-2 text-left font-medium text-primary">
          {nombre} por Unidad
        </caption>
        <thead>
          <tr className="border-b border-border text-xs text-muted">
            <th scope="col" className="px-4 py-2 text-left font-medium">
              Unidad
            </th>
            {COLUMNAS.map((c) => (
              <th key={c} scope="col" className="px-4 py-2 text-right font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {totales.map((t) => (
            <tr key={t.unidad.codigo}>
              <th scope="row" className="px-4 py-2 text-left font-medium">
                {t.unidad.nombre}
              </th>
              <td className="px-4 py-2 text-right font-semibold text-primary">
                {t.cumplenPrimera}
              </td>
              <td className="px-4 py-2 text-right font-semibold text-primary">
                {t.cumplenSegunda}
              </td>
              <td className="px-4 py-2 text-right font-semibold text-primary">{t.cumplenAmbas}</td>
              <td className="px-4 py-2 text-right">{t.presentes ?? "—"}</td>
              <td className="px-4 py-2 text-right">{t.catalogo ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
