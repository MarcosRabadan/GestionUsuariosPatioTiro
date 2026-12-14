import { healthCheckOptions } from "@patio-tiro/api-types";
import { useQuery } from "@tanstack/react-query";
import { EstadoActividad } from "../features/estado-actividad";
import { ExportarExcelCompleto } from "../features/excel-completo";
import { ImportarLibro, UltimaImportacion } from "../features/importacion";

export function HomePage() {
  const health = useQuery(healthCheckOptions());
  const servidorCaido = !health.isLoading && health.data?.database !== "up";

  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      {servidorCaido && (
        <p role="alert" className="rounded-control border border-danger p-3 text-sm text-danger">
          No se puede conectar con el backend. Cierra la app y vuelve a abrirla con iniciar.bat.
        </p>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h1>Ejercicios de patio y tiro de UPROSE</h1>
          <UltimaImportacion />
        </div>
        <ImportarLibro />
        <ExportarExcelCompleto />
      </div>

      <EstadoActividad />
    </div>
  );
}
