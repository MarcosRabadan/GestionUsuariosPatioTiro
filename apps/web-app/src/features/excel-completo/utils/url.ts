import { client, type ExcelCompletoDescargarData } from "@patio-tiro/api-types";

/**
 * URL del Excel completo. Se descarga con un enlace: el cliente generado espera JSON y aquí
 * llega un fichero.
 */
export function urlDelExcelCompleto(): string {
  const datos: ExcelCompletoDescargarData = { url: "/api/v1/excel-completo.xlsx" };
  return client.buildUrl(datos);
}
