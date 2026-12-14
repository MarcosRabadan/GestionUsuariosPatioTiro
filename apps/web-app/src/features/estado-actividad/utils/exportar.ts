import { client, type ActividadesPendientesXlsxData } from "@patio-tiro/api-types";

/**
 * URL del Excel de Pendientes con el filtro de Unidad. Se descarga con un enlace: el cliente
 * generado espera JSON y aquí llega un fichero.
 */
export function urlDePendientesXlsx(
  path: ActividadesPendientesXlsxData["path"],
  unidad: string,
): string {
  const datos: ActividadesPendientesXlsxData = {
    url: "/api/v1/actividades/{anio}/{numero}/pendientes.xlsx",
    path,
    query: unidad ? { unidad } : undefined,
  };
  return client.buildUrl(datos);
}
