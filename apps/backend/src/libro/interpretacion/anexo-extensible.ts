import { actividadDeFecha } from "../../actividades/calendario";
import type { Celda, Pestana } from "../pestana";
import { leerCabecera, type Columnas } from "./cabeceras";
import {
  fechaDeConvocatoria,
  type AvisoDeCuadrante,
  type ConvocatoriaInterpretada,
} from "./cuadrante";
import { componer, leerFechas, MESES } from "./fechas";
import { textoComparable, textoTalCual } from "./texto";
import { normalizarTip } from "./tip";
import { esRegistroDeUnidad, resolverUnidad } from "./unidades";

/**
 * El Anexo de Extensible: los Agentes convocados a la Extensible del mes y las plazas libres.
 * Como el Cuadrante, no acredita que se haya hecho.
 */
export interface AnexoExtensibleInterpretado {
  pestana: string;
  /**
   * Mes y año del título («ENERO 2027 (2ª ACTIVIDAD 2026)»); si el título no los trae, los del
   * Cuadrante del libro; `null` si tampoco hay.
   */
  mes: { mes: number; anio: number } | null;
  /**
   * Convocados a Extensible (Práctica EXTENSIBLE) y plazas libres (`tip: null`). La fecha es
   * `AAAA-MM` (solo el mes) cuando el Anexo no dice el día.
   */
  convocatorias: ConvocatoriaInterpretada[];
  avisos: AvisoDeCuadrante[];
}

const NOMBRE_DE_PESTANA = "EXTENSIBLE";
const TITULO = "JORNADAS ACTUALIZACION DEFENSA EXTENSIBLE";

/** Si la pestaña es el Anexo de Extensible: por su nombre o por su título. */
export function esAnexoExtensible(pestana: Pestana): boolean {
  if (textoComparable(pestana.nombre).replace(/\s+/g, "") === NOMBRE_DE_PESTANA) return true;
  return pestana.filas.some((fila) =>
    fila.some((celda) => textoComparable(celda).replace(/\s+/g, " ").includes(TITULO)),
  );
}

export function buscarAnexoExtensible(pestanas: Pestana[]): Pestana | null {
  return pestanas.find((p) => !esRegistroDeUnidad(p.nombre) && esAnexoExtensible(p)) ?? null;
}

/**
 * Lee el Anexo de Extensible: `Nº | FECHAS | (vacía) | UNIDAD | EMPLEO | APELLIDOS | NOMBRE |
 * TIP` (a veces sin Nº y con OBSERVACIONES). Todas sus filas son de la Práctica EXTENSIBLE. Una
 * fila sin fecha coge la de la fila de arriba; si no hay ninguna arriba (el Anexo «CADA VIERNES
 * DE CADA MES» deja FECHAS vacía), la Convocatoria es del mes, sin día (`AAAA-MM`). Una fila
 * numerada o con fecha pero sin Agente es una plaza libre. El mes y el año los da el título o, si
 * no los dice, `mesDelLibro` (el del Cuadrante); de cada celda solo se coge el día. La tabla de
 * Unidades del pie (`CODIGO | CATALOGO | PRESENTES`) termina el Anexo.
 */
export function interpretarAnexoExtensible(
  pestana: Pestana,
  mesDelLibro: AnexoExtensibleInterpretado["mes"] = null,
): AnexoExtensibleInterpretado {
  const avisos: AvisoDeCuadrante[] = [];
  const aviso = (fila: number, motivo: string) =>
    avisos.push({ pestana: pestana.nombre, fila, motivo });

  const mes = mesDelTitulo(pestana) ?? mesDelLibro;
  if (!mes) {
    aviso(
      1,
      "el título del Anexo de Extensible no dice su mes y su año: se usan las fechas de las celdas",
    );
  }
  const referencia = mes ? actividadDeFecha(componer(mes.anio, mes.mes, 1)!) : null;
  const soloMes = mes ? `${mes.anio}-${String(mes.mes).padStart(2, "0")}` : null;

  const convocatorias: ConvocatoriaInterpretada[] = [];
  let columnas: Columnas | null = null;
  let numeroColumna: number | null = null;
  /** La fecha de la última fila que la trae, para las filas que la dejan vacía. */
  let fechaDeArriba: string | null = null;
  let terminado = false;

  pestana.filas.forEach((celdas, i) => {
    const numero = i + 1;
    if (terminado) return;
    if (esCabeceraDeUnidades(celdas)) {
      terminado = true;
      return;
    }
    const cabecera = leerCabecera(celdas);
    if (cabecera) {
      columnas = cabecera;
      const n = celdas.findIndex((c) => ["Nº", "NO", "N", "NUM"].includes(textoComparable(c)));
      numeroColumna = n >= 0 ? n : null;
      fechaDeArriba = null;
      return;
    }
    if (!columnas) return; // títulos

    const tip = normalizarTip(celdas[columnas.tip]);
    const apellidos = leerColumna(celdas, columnas.apellidos);
    const nombre = leerColumna(celdas, columnas.nombre);
    const conAgente = tip !== "" || apellidos !== "" || nombre !== "";
    const celdaFecha = celdas[columnas.fechas];
    const conFecha = textoTalCual(celdaFecha) !== "";
    // Los pies de firma van en la columna Nº, pero no son números.
    const numerada = numeroColumna !== null && /^\d+$/.test(textoTalCual(celdas[numeroColumna]));
    if (!conAgente && !conFecha && !numerada) return; // vacías y pies

    if (conFecha) {
      const leidas = leerFechas(celdaFecha, referencia);
      if ("error" in leidas) {
        fechaDeArriba = null;
        return aviso(numero, `Convocatoria a Extensible que ${leidas.error}`);
      }
      const deCelda = leidas.dias[0]!;
      const { fecha, avisoDeMes } = fechaDeConvocatoria(deCelda, mes);
      if (!fecha) {
        fechaDeArriba = null;
        return aviso(numero, `el día ${deCelda.slice(8, 10)} no existe en ese mes`);
      }
      if (avisoDeMes) aviso(numero, avisoDeMes);
      fechaDeArriba = fecha;
    }
    const fecha = fechaDeArriba ?? soloMes;
    if (!fecha) {
      if (conAgente) aviso(numero, "Convocatoria a Extensible sin fecha");
      return;
    }
    if (conAgente && !tip) return aviso(numero, "Agente convocado a Extensible sin TIP");

    const actividad = actividadDeFecha(fechaDeArriba ?? `${soloMes}-01`);
    if (!actividad) {
      return aviso(
        numero,
        "la Convocatoria a Extensible cae en julio o agosto, fuera de una Actividad",
      );
    }
    const unidadEscrita = leerColumna(celdas, columnas.unidad);
    convocatorias.push({
      tip: tip || null,
      apellidos,
      nombre,
      empleo: leerColumna(celdas, columnas.empleo),
      fecha,
      practica: "EXTENSIBLE",
      unidad: unidadEscrita ? (resolverUnidad(unidadEscrita)?.codigo ?? null) : null,
      actividad,
      pestana: pestana.nombre,
      fila: numero,
    });
  });

  return { pestana: pestana.nombre, mes, convocatorias, avisos };
}

/** «ENERO 2027 (2ª ACTIVIDAD 2026)» → enero de 2027: el primer mes con año de los títulos. */
const MES_Y_ANIO = new RegExp(`\\b(${Object.keys(MESES).join("|")})\\b\\D{0,10}?(\\d{4})\\b`);

function mesDelTitulo(pestana: Pestana): AnexoExtensibleInterpretado["mes"] {
  for (const fila of pestana.filas) {
    if (leerCabecera(fila)) return null;
    for (const celda of fila) {
      const texto = textoComparable(celda).replace(/\s+/g, " ");
      const encontrado = MES_Y_ANIO.exec(texto);
      if (encontrado) return { mes: MESES[encontrado[1]!]!, anio: Number(encontrado[2]) };
    }
  }
  return null;
}

/** La tabla de Unidades del pie: una fila con CATALOGO y PRESENTES. */
function esCabeceraDeUnidades(fila: Celda[]): boolean {
  const textos = fila.map(textoComparable);
  return textos.includes("CATALOGO") && textos.includes("PRESENTES");
}

function leerColumna(fila: Celda[], columna: number | null): string {
  return columna === null ? "" : textoTalCual(fila[columna]);
}
