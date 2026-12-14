import * as XLSX from "xlsx";

/** Una fecha `AAAA-MM-DD`, que se escribe como fecha de Excel (número de serie con formato). */
export interface CeldaFecha {
  fecha: string;
}

export type CeldaAEscribir = string | number | CeldaFecha | null;

/** Una pestaña a escribir. `filas[0]` es la fila 1 y cada fila empieza en la columna A. */
export interface HojaAEscribir {
  nombre: string;
  filas: CeldaAEscribir[][];
  /** Filas (desde 0) en negrita: títulos y cabeceras. */
  negrita: number[];
}

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const FORMATO_FECHA = "dd/mm/yyyy";
/** Día 0 de los números de serie de Excel (sistema 1900). */
const ORIGEN_EXCEL = Date.UTC(1899, 11, 30);
const MS_POR_DIA = 24 * 60 * 60 * 1000;

/**
 * Escribe un libro `.xlsx` con las pestañas dadas: fechas como fechas de Excel, anchos de
 * columna según el contenido y las filas indicadas en negrita. Como `lector-libro.ts`, es lo
 * único que sabe de SheetJS al escribir el Excel completo; no sabe nada del dominio.
 */
export function escribirLibro(hojas: HojaAEscribir[]): Buffer {
  const libro = XLSX.utils.book_new();
  const negritas: string[][] = [];
  for (const hoja of hojas) {
    const ws: XLSX.WorkSheet = {};
    const columnas = Math.max(1, ...hoja.filas.map((f) => f.length));
    hoja.filas.forEach((fila, r) =>
      fila.forEach((valor, c) => {
        if (valor !== null && valor !== "") ws[XLSX.utils.encode_cell({ r, c })] = celda(valor);
      }),
    );
    ws["!ref"] = XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: Math.max(hoja.filas.length - 1, 0), c: columnas - 1 },
    });
    ws["!cols"] = anchos(hoja.filas, columnas).map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(libro, ws, hoja.nombre);
    negritas.push(
      hoja.negrita.flatMap((r) =>
        (hoja.filas[r] ?? []).flatMap((valor, c) =>
          valor !== null && valor !== "" ? [XLSX.utils.encode_cell({ r, c })] : [],
        ),
      ),
    );
  }
  const escrito = XLSX.write(libro, { type: "buffer", bookType: "xlsx", compression: true });
  return conNegrita(escrito as Buffer, negritas);
}

function celda(valor: string | number | CeldaFecha): XLSX.CellObject {
  if (typeof valor === "string") return { t: "s", v: valor };
  if (typeof valor === "number") return { t: "n", v: valor };
  return { t: "n", v: serieExcel(valor.fecha), z: FORMATO_FECHA };
}

function serieExcel(fecha: string): number {
  return Math.round((Date.parse(`${fecha}T00:00:00Z`) - ORIGEN_EXCEL) / MS_POR_DIA);
}

/**
 * Ancho de cada columna (en caracteres): el del texto más largo, sin contar las filas de una sola
 * celda (los títulos), que pueden desbordar.
 */
function anchos(filas: CeldaAEscribir[][], columnas: number): number[] {
  const resultado = Array.from({ length: columnas }, () => 6);
  for (const fila of filas) {
    if (fila.filter((v) => v !== null && v !== "").length < 2) continue;
    fila.forEach((valor, c) => {
      if (valor === null) return;
      const largo = typeof valor === "object" ? FORMATO_FECHA.length : String(valor).length;
      resultado[c] = Math.max(resultado[c]!, Math.min(largo + 2, 40));
    });
  }
  return resultado;
}

/**
 * SheetJS (edición comunidad) no escribe la negrita, así que se añade al `.xlsx` ya escrito: una
 * fuente en negrita y un estilo que la usa en `styles.xml`, y ese estilo en las celdas indicadas.
 */
function conNegrita(contenido: Buffer, negritas: string[][]): Buffer {
  if (negritas.every((celdas) => celdas.length === 0)) return contenido;
  const zip = XLSX.CFB.read(contenido, { type: "buffer" });
  const leer = (ruta: string) => {
    const entrada = XLSX.CFB.find(zip, ruta);
    if (!entrada) throw new Error(`El libro escrito no tiene ${ruta}`);
    return entrada;
  };
  const escribir = (entrada: ReturnType<typeof leer>, xml: string) => {
    entrada.content = Buffer.from(xml, "utf8");
    entrada.size = entrada.content.length;
  };

  const estilos = leer("/xl/styles.xml");
  let xml = Buffer.from(estilos.content as Uint8Array).toString("utf8");
  let fuente = 0;
  xml = xml.replace(/<fonts count="(\d+)">([\s\S]*?)<\/fonts>/, (_, n: string, fuentes: string) => {
    fuente = Number(n);
    const negrita =
      '<font><b/><sz val="12"/><color theme="1"/><name val="Calibri"/><family val="2"/>' +
      '<scheme val="minor"/></font>';
    return `<fonts count="${fuente + 1}">${fuentes}${negrita}</fonts>`;
  });
  let estilo = 0;
  xml = xml.replace(/<cellXfs count="(\d+)">([\s\S]*?)<\/cellXfs>/, (_, n: string, xfs: string) => {
    estilo = Number(n);
    const xf = `<xf numFmtId="0" fontId="${fuente}" fillId="0" borderId="0" xfId="0" applyFont="1"/>`;
    return `<cellXfs count="${estilo + 1}">${xfs}${xf}</cellXfs>`;
  });
  escribir(estilos, xml);

  negritas.forEach((celdas, i) => {
    if (celdas.length === 0) return;
    const hoja = leer(`/xl/worksheets/sheet${i + 1}.xml`);
    let xmlHoja = Buffer.from(hoja.content as Uint8Array).toString("utf8");
    for (const ref of celdas) {
      xmlHoja = xmlHoja.replace(
        new RegExp(`<c r="${ref}"( s="\\d+")?`),
        `<c r="${ref}" s="${estilo}"`,
      );
    }
    escribir(hoja, xmlHoja);
  });

  return XLSX.CFB.write(zip, { type: "buffer", fileType: "zip", compression: true }) as Buffer;
}
