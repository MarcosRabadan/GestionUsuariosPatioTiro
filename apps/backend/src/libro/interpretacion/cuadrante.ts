import { actividadDeFecha, type Actividad } from "../../actividades/calendario";
import type { Celda, Pestana } from "../pestana";
import { leerCabecera, type Columnas } from "./cabeceras";
import { componer, leerFechas, MESES } from "./fechas";
import { leerObservaciones, type Practica } from "./observaciones";
import { textoComparable, textoTalCual } from "./texto";
import { normalizarTip } from "./tip";
import { esRegistroDeUnidad, resolverUnidad } from "./unidades";

/**
 * Una fila del Cuadrante: un Agente convocado a una Práctica en una fecha, o una plaza libre
 * (sin TIP). No acredita que la Sesión se haya hecho.
 */
export interface ConvocatoriaInterpretada {
  /** TIP normalizado, o `null` si es una plaza libre. */
  tip: string | null;
  apellidos: string;
  nombre: string;
  empleo: string;
  /** `AAAA-MM-DD`: el día de la celda, con el mes y el año del título (ver `fechaDeConvocatoria`). */
  fecha: string;
  practica: Practica;
  /** Código de la Unidad canónica, o `null` si la fila no la dice o no se reconoce. */
  unidad: string | null;
  actividad: Actividad;
  pestana: string;
  /** Desde 1, como en el Excel. */
  fila: number;
}

/** Una fila de la tabla de Unidades del Cuadrante. */
export interface CifrasDeUnidad {
  /** Código de la Unidad canónica. */
  unidad: string;
  /** El CODIGO de la tabla, tal como viene. */
  codigo: string;
  catalogo: number | null;
  presentes: number | null;
}

export interface AvisoDeCuadrante {
  pestana: string;
  fila: number;
  motivo: string;
}

export interface CuadranteInterpretado {
  /** Nombre de la pestaña: cambia cada mes. */
  pestana: string;
  /** Mes y año que dan las fechas: los del título, o si no los trae, los del nombre de la pestaña. */
  mes: { mes: number; anio: number } | null;
  /** Agentes convocados y plazas libres (`tip: null`). */
  convocatorias: ConvocatoriaInterpretada[];
  /** La tabla de Unidades; vacía si el Cuadrante no la trae. */
  unidades: CifrasDeUnidad[];
  avisos: AvisoDeCuadrante[];
}

const NOMBRES_DE_MES = Object.fromEntries(Object.entries(MESES).map(([n, m]) => [m, n]));

/**
 * El Cuadrante es la pestaña que no es Registro de Unidad y tiene la cabecera de filas (FECHAS…
 * TIP) o el título «ANEXO II-MES AÑO». Su nombre cambia cada mes, así que no se mira.
 */
export function buscarCuadrante(pestanas: Pestana[]): Pestana | null {
  return (
    pestanas.find(
      (p) =>
        !esRegistroDeUnidad(p.nombre) &&
        p.filas.some((fila) => leerCabecera(fila) !== null || tituloDeFila(fila) !== null),
    ) ?? null
  );
}

/**
 * Lee el Cuadrante: las Convocatorias (filas con Agente), las plazas libres (filas sin nombre)
 * y la tabla de Unidades (CODIGO, CATALOGO, PRESENTES). Las filas con solo una fecha, las
 * vacías y la fila TOTAL se ignoran.
 *
 * El mes y el año los da el título («ANEXO II-ENERO 2027»); de cada celda solo se coge el día
 * (ver `fechaDeConvocatoria`). Si el título no trae mes y año, se usan los del nombre de la
 * pestaña («ENERO 27  2027») y se avisa.
 */
export function interpretarCuadrante(pestana: Pestana): CuadranteInterpretado {
  const avisos: AvisoDeCuadrante[] = [];
  const aviso = (fila: number, motivo: string) =>
    avisos.push({ pestana: pestana.nombre, fila, motivo });

  const mes = mesDelCuadrante(pestana, aviso);
  const convocatorias: ConvocatoriaInterpretada[] = [];
  const unidades: CifrasDeUnidad[] = [];
  let avisoDeAnio = false;

  let columnas: Columnas | null = null;
  let tablaDeUnidades: ColumnasDeUnidades | null = null;

  pestana.filas.forEach((celdas, i) => {
    const numero = i + 1;
    const cabeceraDeUnidades = leerCabeceraDeUnidades(celdas);
    if (cabeceraDeUnidades) {
      tablaDeUnidades = cabeceraDeUnidades;
      return;
    }
    if (tablaDeUnidades) {
      const cifras = leerFilaDeUnidad(celdas, tablaDeUnidades, (m) => aviso(numero, m));
      if (cifras) unidades.push(cifras);
      return;
    }
    const cabecera = leerCabecera(celdas);
    if (cabecera) {
      columnas = cabecera;
      return;
    }
    if (!columnas) return; // títulos

    const leida = leerFilaDeConvocatoria(celdas, columnas, mes);
    if (!leida) return;
    if ("motivo" in leida) return aviso(numero, leida.motivo);
    if (leida.avisoDeMes) aviso(numero, leida.avisoDeMes);
    if (leida.anioDeCelda !== null && !avisoDeAnio && mes) {
      avisoDeAnio = true;
      aviso(
        numero,
        `las fechas de las celdas son de ${leida.anioDeCelda} y no coinciden con el título ` +
          `(${NOMBRES_DE_MES[mes.mes]} ${mes.anio}): se usa el año del título`,
      );
    }
    convocatorias.push({ ...leida.convocatoria, pestana: pestana.nombre, fila: numero });
  });

  return { pestana: pestana.nombre, mes, convocatorias, unidades, avisos };
}

/** «ANEXO II-ENERO 2027» → mes y año (el año puede faltar: «ANEXO II-OCTUBRE»). */
const TITULO = /\bANEXO\b[^A-Z]*(?:[IVX]+\b)?[^A-Z]*([A-Z]+)(?:\D*(\d{4}))?/;
/** «ENERO 27  2027» → mes y año. */
const NOMBRE_DE_PESTANA = /^([A-Z]+)\b\D*?(?:\d{1,2}\D+)?(\d{4})\b/;

function tituloDeFila(fila: Celda[]): { mes: number | null; anio: number | null } | null {
  for (const celda of fila) {
    const titulo = TITULO.exec(textoComparable(celda).replace(/\s+/g, " "));
    if (titulo) {
      return {
        mes: MESES[titulo[1]!] ?? null,
        anio: titulo[2] ? Number(titulo[2]) : null,
      };
    }
  }
  return null;
}

function mesDelCuadrante(
  pestana: Pestana,
  aviso: (fila: number, motivo: string) => void,
): CuadranteInterpretado["mes"] {
  let filaDelTitulo = 1;
  for (const [i, fila] of pestana.filas.entries()) {
    const titulo = tituloDeFila(fila);
    if (!titulo) continue;
    if (titulo.mes && titulo.anio) return { mes: titulo.mes, anio: titulo.anio };
    filaDelTitulo = i + 1;
    break;
  }

  const nombre = NOMBRE_DE_PESTANA.exec(textoComparable(pestana.nombre).replace(/\s+/g, " "));
  const mesDelNombre = nombre ? MESES[nombre[1]!] : undefined;
  if (nombre && mesDelNombre) {
    const anio = Number(nombre[2]);
    aviso(
      filaDelTitulo,
      `el título del Cuadrante no dice su mes y su año: se usan los del nombre de la pestaña ` +
        `(${NOMBRES_DE_MES[mesDelNombre]} ${anio})`,
    );
    return { mes: mesDelNombre, anio };
  }
  aviso(
    filaDelTitulo,
    "ni el título del Cuadrante ni el nombre de la pestaña dicen su mes y su año: " +
      "se usan las fechas de las celdas",
  );
  return null;
}

type FilaDeConvocatoria =
  | {
      convocatoria: Omit<ConvocatoriaInterpretada, "pestana" | "fila">;
      /** Año de la celda si no coincide con el que da el título. */
      anioDeCelda: number | null;
      avisoDeMes: string | null;
    }
  | { motivo: string }
  | null;

function leerFilaDeConvocatoria(
  celdas: Celda[],
  columnas: Columnas,
  mes: CuadranteInterpretado["mes"],
): FilaDeConvocatoria {
  const tip = normalizarTip(celdas[columnas.tip]);
  const apellidos = leerColumna(celdas, columnas.apellidos);
  const nombre = leerColumna(celdas, columnas.nombre);
  const textoPractica = leerColumna(celdas, columnas.observaciones ?? columnas.tip + 1);
  const observacion = leerObservaciones(textoPractica);
  const practica =
    observacion.tipo === "practicas" && observacion.practicas.length === 1
      ? observacion.practicas[0]!
      : null;
  const conAgente = tip !== "" || apellidos !== "" || nombre !== "";

  // Vacías, separadores y filas con solo la fecha.
  if (!practica && !conAgente) return null;
  if (!practica) {
    return { motivo: `no dice a qué Práctica está convocado («${textoPractica}»)` };
  }
  if (conAgente && !tip) return { motivo: "Agente convocado sin TIP" };

  const referencia = mes ? actividadDeFecha(componer(mes.anio, mes.mes, 1)!) : null;
  const leidas = leerFechas(celdas[columnas.fechas], referencia);
  if ("error" in leidas) {
    if (!conAgente) return null;
    return { motivo: `Convocatoria que ${leidas.error}` };
  }
  const deCelda = leidas.dias[0]!;
  const { fecha, avisoDeMes } = fechaDeConvocatoria(deCelda, mes);
  if (!fecha) return { motivo: `el día ${deCelda.slice(8, 10)} no existe en ese mes` };
  const actividad = actividadDeFecha(fecha);
  if (!actividad)
    return { motivo: `la Convocatoria cae en julio o agosto, fuera de una Actividad` };

  const unidadEscrita = leerColumna(celdas, columnas.unidad);
  return {
    convocatoria: {
      tip: tip || null,
      apellidos,
      nombre,
      empleo: leerColumna(celdas, columnas.empleo),
      fecha,
      practica,
      unidad: unidadEscrita ? (resolverUnidad(unidadEscrita)?.codigo ?? null) : null,
      actividad,
    },
    anioDeCelda: deCelda.slice(0, 4) !== fecha.slice(0, 4) ? Number(deCelda.slice(0, 4)) : null,
    avisoDeMes,
  };
}

/**
 * Fecha de una Convocatoria. De la celda solo vale el día: el mes y el año los da el título.
 * Un Cuadrante puede empezar a finales del mes anterior (el de diciembre trae patio el 30 de
 * noviembre), así que si el mes de la celda es el del título o el anterior, se respeta, con el
 * año que le toca (el diciembre de un Cuadrante de enero es del año anterior). Si es cualquier
 * otro mes, se usa el del título y se avisa. Sin título, la fecha de la celda tal cual.
 */
export function fechaDeConvocatoria(
  deCelda: string,
  mes: CuadranteInterpretado["mes"],
): { fecha: string | null; avisoDeMes: string | null } {
  if (!mes) return { fecha: deCelda, avisoDeMes: null };
  const mesDeCelda = Number(deCelda.slice(5, 7));
  const dia = Number(deCelda.slice(8, 10));
  const anterior = mes.mes === 1 ? 12 : mes.mes - 1;

  if (mesDeCelda === mes.mes) return { fecha: componer(mes.anio, mes.mes, dia), avisoDeMes: null };
  if (mesDeCelda === anterior) {
    const anio = mes.mes === 1 ? mes.anio - 1 : mes.anio;
    return { fecha: componer(anio, anterior, dia), avisoDeMes: null };
  }
  return {
    fecha: componer(mes.anio, mes.mes, dia),
    avisoDeMes:
      `la fecha ${deCelda.slice(8, 10)}/${deCelda.slice(5, 7)}/${deCelda.slice(0, 4)} no es ` +
      `del mes del título (${NOMBRES_DE_MES[mes.mes]} ${mes.anio}): se usa el del título`,
  };
}

interface ColumnasDeUnidades {
  nombre: number;
  codigo: number | null;
  catalogo: number;
  presentes: number;
}

/** Cabecera de la tabla de Unidades: ` | CODIGO | CATALOGO | PRESENTES`. */
function leerCabeceraDeUnidades(fila: Celda[]): ColumnasDeUnidades | null {
  const indice = (texto: string) => fila.findIndex((c) => textoComparable(c) === texto);
  const catalogo = indice("CATALOGO");
  const presentes = indice("PRESENTES");
  if (catalogo < 0 || presentes < 0) return null;
  const codigo = indice("CODIGO");
  const primera = codigo >= 0 ? codigo : catalogo;
  return {
    nombre: Math.max(primera - 1, 0),
    codigo: codigo >= 0 ? codigo : null,
    catalogo,
    presentes,
  };
}

function leerFilaDeUnidad(
  celdas: Celda[],
  columnas: ColumnasDeUnidades,
  aviso: (motivo: string) => void,
): CifrasDeUnidad | null {
  const nombre = textoTalCual(celdas[columnas.nombre]);
  if (!nombre || textoComparable(nombre) === "TOTAL") return null;
  const unidad = resolverUnidad(nombre);
  if (!unidad) {
    aviso(`no se reconoce la Unidad «${nombre}» de la tabla del Cuadrante`);
    return null;
  }
  return {
    unidad: unidad.codigo,
    codigo: columnas.codigo === null ? "" : textoTalCual(celdas[columnas.codigo]),
    catalogo: numero(celdas[columnas.catalogo]),
    presentes: numero(celdas[columnas.presentes]),
  };
}

function numero(celda: Celda | undefined): number | null {
  if (typeof celda === "number" && Number.isFinite(celda)) return celda;
  if (typeof celda === "string" && /^\s*\d+\s*$/.test(celda)) return Number(celda);
  return null;
}

function leerColumna(fila: Celda[], columna: number | null): string {
  return columna === null ? "" : textoTalCual(fila[columna]);
}
