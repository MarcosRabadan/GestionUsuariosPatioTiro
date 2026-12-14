import { urlDelExcelCompleto } from "../utils/url";

/**
 * Descarga el Excel con el estado actual, incluidas las correcciones a mano, con la misma
 * estructura que el mensual.
 */
export function ExportarExcelCompleto() {
  return (
    <a
      href={urlDelExcelCompleto()}
      download
      className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-control border border-border bg-background px-4 text-sm font-medium transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      Exportar Excel completo
    </a>
  );
}
