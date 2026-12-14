import * as XLSX from "xlsx";
import type { Actividad } from "./calendario";
import type { EstadoDeAgente, PracticaObligatoria } from "./estado-actividad";

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const CABECERA = ["Unidad", "Empleo", "Apellidos", "Nombre", "TIP", "Le faltan", "Convocatoria"];

const NOMBRE_PRACTICA: Record<PracticaObligatoria, string> = { TIRO: "Tiro", PATIO: "Patio" };

/**
 * Filas de la hoja de Pendientes: la cabecera y un Agente Pendiente por fila, en el orden en que
 * llegan. Los que cumplen no salen.
 */
export function filasDePendientes(estados: EstadoDeAgente[]): string[][] {
  return [
    CABECERA,
    ...estados
      .filter((e) => !e.cumple)
      .map((e) => [
        e.unidad.codigo,
        e.empleo,
        e.apellidos,
        e.nombre,
        e.tip,
        e.faltan.map((p) => NOMBRE_PRACTICA[p]).join(" y "),
        e.convocatorias
          .map((c) => `${formatearFecha(c.fecha)} ${NOMBRE_PRACTICA[c.practica]}`)
          .join("; "),
      ]),
  ];
}

/** Libro `.xlsx` con una hoja «Pendientes». */
export function libroDePendientes(estados: EstadoDeAgente[]): Buffer {
  const libro = XLSX.utils.book_new();
  const hoja = XLSX.utils.aoa_to_sheet(filasDePendientes(estados));
  XLSX.utils.book_append_sheet(libro, hoja, "Pendientes");
  return XLSX.write(libro, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

/** `pendientes-2a-actividad-2026-NUS.xlsx`; sin Unidad si no se filtra. */
export function nombreDeFichero({ anio, numero }: Actividad, unidad?: string): string {
  const sufijo = unidad ? `-${unidad.replace(/[^A-Za-z0-9.]+/g, "-")}` : "";
  return `pendientes-${numero}a-actividad-${anio}${sufijo}.xlsx`;
}

/** `2026-11-30` → `30/11/2026`. */
function formatearFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}`;
}
