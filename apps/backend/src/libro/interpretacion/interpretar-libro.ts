import {
  actividadDeFecha,
  compararActividades,
  type Actividad,
} from "../../actividades/calendario";
import type { Celda, Pestana } from "../pestana";
import { leerCabecera, type Columnas } from "./cabeceras";
import {
  buscarAnexoExtensible,
  interpretarAnexoExtensible,
  type AnexoExtensibleInterpretado,
} from "./anexo-extensible";
import { buscarCuadrante, interpretarCuadrante, type CuadranteInterpretado } from "./cuadrante";
import {
  anioCompleto,
  componer,
  fechaDeSerie,
  fechaEnActividad,
  leerFechas,
  type FechasLeidas,
} from "./fechas";
import { estaAnulada, leerObservaciones, type DiaIndicado, type Practica } from "./observaciones";
import { textoComparable, textoTalCual } from "./texto";
import { normalizarTip } from "./tip";
import { esRegistroDeUnidad, resolverUnidad, type UnidadCanonica } from "./unidades";

/**
 * Una Sesión leída de un Registro de Unidad o del Anexo de Extensible, con los datos del Agente
 * tal como vienen.
 */
export interface SesionInterpretada {
  tip: string;
  apellidos: string;
  nombre: string;
  empleo: string;
  /** `AAAA-MM-DD`, o `AAAA-MM` (solo el mes) si es del Anexo de Extensible y no dice el día. */
  fecha: string;
  practica: Practica;
  /** Código de la Unidad canónica. */
  unidad: string;
  actividad: Actividad;
  /** Pestaña y fila (desde 1, como en el Excel) de origen. */
  pestana: string;
  fila: number;
}

/** Una fila con TIP que no se ha podido convertir en Sesiones, y por qué. */
export interface AvisoDeImportacion {
  pestana: string;
  /** Desde 1, como en el Excel. */
  fila: number;
  motivo: string;
}

export interface LibroInterpretado {
  /** Nombres de las pestañas que se han leído como Registro de Unidad. */
  registrosDeUnidad: string[];
  /** El Cuadrante del mes, o `null` si el libro no lo trae. Sus avisos van en `avisos`. */
  cuadrante: CuadranteInterpretado | null;
  /** El Anexo de Extensible, o `null` si el libro no trae la pestaña. Sus avisos van en `avisos`. */
  anexoExtensible: AnexoExtensibleInterpretado | null;
  /** Actividad del libro: la que da año a las fechas en texto sin año. */
  actividad: Actividad | null;
  sesiones: SesionInterpretada[];
  avisos: AvisoDeImportacion[];
}

interface FilaDeRegistro {
  pestana: string;
  /** Desde 1, como en el Excel. */
  numero: number;
  celdas: Celda[];
  columnas: Columnas;
}

/**
 * Interpreta las pestañas del libro. Es puro: no sabe nada de la librería de Excel ni de la
 * base de datos. Lee los Registros de Unidad: las filas sin TIP (títulos, vacías) se ignoran,
 * las anuladas no cuentan y las que tienen TIP pero no se entienden dan un aviso.
 */
export function interpretarLibro(pestanas: Pestana[]): LibroInterpretado {
  const registros = pestanas.filter((p) => esRegistroDeUnidad(p.nombre));
  const filas = registros.flatMap(filasDeRegistro);
  const actividad = actividadDelLibro(
    pestanas.filter((p) => !esRegistroDeUnidad(p.nombre)),
    filas,
  );

  const sesiones: SesionInterpretada[] = [];
  const avisos: AvisoDeImportacion[] = [];
  for (const fila of filas) {
    const resultado = interpretarFila(fila, actividad);
    const origen = { pestana: fila.pestana, fila: fila.numero };
    if ("motivo" in resultado) avisos.push({ ...origen, motivo: resultado.motivo });
    else sesiones.push(...resultado.sesiones.map((s) => ({ ...s, ...origen })));
  }

  // El Anexo de Extensible también tiene la cabecera de filas: no puede ser el Cuadrante.
  const pestanaAnexo = buscarAnexoExtensible(pestanas);
  const pestanaCuadrante = buscarCuadrante(pestanas.filter((p) => p !== pestanaAnexo));
  const cuadrante = pestanaCuadrante ? interpretarCuadrante(pestanaCuadrante) : null;
  // Si el título del Anexo no dice el mes, vale el del Cuadrante.
  const anexoExtensible = pestanaAnexo
    ? interpretarAnexoExtensible(pestanaAnexo, cuadrante?.mes ?? null)
    : null;
  if (anexoExtensible) {
    const delAnexo = sesionesDelAnexo(anexoExtensible, sesiones);
    sesiones.push(...delAnexo.sesiones);
    avisos.unshift(...anexoExtensible.avisos, ...delAnexo.avisos);
  }
  if (cuadrante) avisos.unshift(...cuadrante.avisos);

  return {
    registrosDeUnidad: registros.map((p) => p.nombre),
    cuadrante,
    anexoExtensible,
    actividad,
    sesiones,
    avisos,
  };
}

/**
 * Quien figura con TIP en el Anexo de Extensible («PERSONAL ASISTENTE») ha hecho el Extensible:
 * cada fila es una Sesión de EXTENSIBLE, del día de la fila o solo del mes (`AAAA-MM`) si el
 * Anexo no lo dice. La Unidad es la de la fila o, si no la dice, la de su Sesión más reciente
 * del libro. No se repite si su Registro de Unidad ya trae ese Extensible (el mismo día, o
 * cualquier día del mes si el Anexo no dice el día).
 */
function sesionesDelAnexo(
  anexo: AnexoExtensibleInterpretado,
  deRegistros: SesionInterpretada[],
): { sesiones: SesionInterpretada[]; avisos: AvisoDeImportacion[] } {
  const sesiones: SesionInterpretada[] = [];
  const avisos: AvisoDeImportacion[] = [];
  for (const c of anexo.convocatorias) {
    if (!c.tip) continue; // plaza libre
    const yaHecho = deRegistros.some(
      (s) => s.tip === c.tip && s.practica === "EXTENSIBLE" && s.fecha.startsWith(c.fecha),
    );
    if (yaHecho) continue;
    const unidad =
      c.unidad ??
      deRegistros.filter((s) => s.tip === c.tip).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
        ?.unidad;
    if (!unidad) {
      avisos.push({
        pestana: c.pestana,
        fila: c.fila,
        motivo: "Extensible sin Unidad: la fila no la dice y el Agente no sale en ningún Registro",
      });
      continue;
    }
    sesiones.push({
      tip: c.tip,
      apellidos: c.apellidos,
      nombre: c.nombre,
      empleo: c.empleo,
      fecha: c.fecha,
      practica: "EXTENSIBLE",
      unidad,
      actividad: c.actividad,
      pestana: c.pestana,
      fila: c.fila,
    });
  }
  return { sesiones, avisos };
}

/**
 * Las filas de datos de un Registro de Unidad, cada una con las columnas de su bloque. Cada
 * cabecera (también las repetidas a mitad de pestaña) abre un bloque nuevo; lo que hay antes de
 * la primera cabecera son títulos.
 */
function filasDeRegistro(pestana: Pestana): FilaDeRegistro[] {
  const filas: FilaDeRegistro[] = [];
  let columnas: Columnas | null = null;
  pestana.filas.forEach((celdas, i) => {
    const cabecera = leerCabecera(celdas);
    if (cabecera) columnas = cabecera;
    else if (columnas) filas.push({ pestana: pestana.nombre, numero: i + 1, celdas, columnas });
  });
  return filas;
}

const TITULO_CON_ACTIVIDAD = /\b([12]) ?\.? ?[ªº°A]? ?ACTIVIDAD\b\D{0,10}(\d{4})/;

/**
 * Actividad del libro, para dar año a las fechas en texto que no lo traen:
 * 1. la del título del Cuadrante («… 2ª ACTIVIDAD 2026»), buscada en las pestañas que no son
 *    Registro de Unidad;
 * 2. si ningún título la dice, la más reciente de las fechas en número de serie de los
 *    Registros de Unidad (acumulan las Sesiones del año, así que la última es la del libro).
 */
function actividadDelLibro(otras: Pestana[], filas: FilaDeRegistro[]): Actividad | null {
  for (const pestana of otras) {
    for (const celdas of pestana.filas) {
      for (const celda of celdas) {
        const titulo = TITULO_CON_ACTIVIDAD.exec(textoComparable(celda).replace(/\s+/g, " "));
        if (titulo) return { anio: Number(titulo[2]), numero: Number(titulo[1]) as 1 | 2 };
      }
    }
  }

  const actividades = filas
    .map((f) => fechaDeSerie(f.celdas[f.columnas.fechas]))
    .map((fecha) => (fecha ? actividadDeFecha(fecha) : null))
    .filter((a): a is Actividad => a !== null)
    .sort(compararActividades);
  return actividades[0] ?? null;
}

type SesionDeFila = Omit<SesionInterpretada, "pestana" | "fila">;
type ResultadoDeFila = { sesiones: SesionDeFila[] } | { motivo: string };

const NINGUNA: ResultadoDeFila = { sesiones: [] };

function interpretarFila(
  fila: FilaDeRegistro,
  actividadDelLibro: Actividad | null,
): ResultadoDeFila {
  const { celdas, columnas } = fila;
  const tip = normalizarTip(celdas[columnas.tip]);
  if (!tip) return NINGUNA; // títulos, filas vacías, totales…
  if (estaAnulada(celdas)) return NINGUNA;

  const textoObservaciones = observacionesDeFila(celdas, columnas);
  const observacion = leerObservaciones(textoObservaciones);
  if (observacion.tipo === "desconocida") {
    return { motivo: `OBSERVACIONES «${textoObservaciones}» no se entiende` };
  }

  const fechas = leerFechas(celdas[columnas.fechas], actividadDelLibro);
  let practicas: { fecha: string; practica: Practica }[];

  if (observacion.tipo === "solo") {
    const fecha = fechaDeSolo(observacion.dia, fechas, actividadDelLibro);
    if (!fecha) return { motivo: `no se sabe la fecha de «${textoObservaciones}»` };
    practicas = [{ fecha, practica: observacion.practica }];
  } else {
    if ("error" in fechas) return { motivo: `tiene TIP pero ${fechas.error}` };
    const [primerDia, segundoDia] = fechas.dias as [string, string | undefined];

    if (observacion.tipo === "sin-practica") {
      // Así se anotaba en el primer bloque del año: dos días, primero patio y luego tiro.
      // Si una nota dice qué Práctica falta («LE FALTA PATIO»), esa no se cuenta.
      if (!segundoDia) return { motivo: "OBSERVACIONES no dice qué Práctica se hizo" };
      practicas = [
        { fecha: primerDia, practica: "PATIO" as Practica },
        { fecha: segundoDia, practica: "TIRO" as Practica },
      ].filter(({ practica }) => !observacion.falta.includes(practica));
    } else if (observacion.practicas.length === 2) {
      // El primer día, la primera Práctica nombrada; el segundo día, la otra.
      const [primera, segunda] = observacion.practicas as [Practica, Practica];
      if (!segundoDia) {
        return { motivo: `«${textoObservaciones}» necesita una fecha de dos días` };
      }
      practicas = [
        { fecha: primerDia, practica: primera },
        { fecha: segundoDia, practica: segunda },
      ];
    } else {
      // Una sola Práctica: con una fecha de dos días, se toma el primero.
      practicas = [{ fecha: primerDia, practica: observacion.practicas[0]! }];
    }
  }

  const unidadEscrita = leerColumna(celdas, columnas.unidad);
  const unidad = (unidadEscrita && resolverUnidad(unidadEscrita)) || unidadDePestana(fila);
  if (!unidad) return { motivo: `no se reconoce la Unidad «${unidadEscrita}»` };

  const sesiones: SesionDeFila[] = [];
  for (const { fecha, practica } of practicas) {
    const actividad = actividadDeFecha(fecha);
    if (!actividad) {
      return {
        motivo: `la fecha ${formatear(fecha)} cae en julio o agosto, fuera de una Actividad`,
      };
    }
    sesiones.push({
      tip,
      apellidos: leerColumna(celdas, columnas.apellidos),
      nombre: leerColumna(celdas, columnas.nombre),
      empleo: leerColumna(celdas, columnas.empleo),
      fecha,
      practica,
      unidad: unidad.codigo,
      actividad,
    });
  }
  return { sesiones };
}

/**
 * Fecha de un `SOLO … DIA`: lo que falta (mes, año) sale de la fecha de la fila; si la fila no
 * tiene fecha y falta el año, de la Actividad del libro.
 */
function fechaDeSolo(
  { dia, mes, anio }: DiaIndicado,
  fechasDeFila: FechasLeidas,
  actividadDelLibro: Actividad | null,
): string | null {
  const deFila = "dias" in fechasDeFila ? fechasDeFila.dias[0] : undefined;
  const mesFinal = mes ?? (deFila ? Number(deFila.slice(5, 7)) : null);
  if (!mesFinal) return null;
  if (anio !== null) return componer(anioCompleto(anio), mesFinal, dia);
  if (deFila) return componer(Number(deFila.slice(0, 4)), mesFinal, dia);
  return actividadDelLibro ? fechaEnActividad(dia, mesFinal, actividadDelLibro) : null;
}

function unidadDePestana(fila: FilaDeRegistro): UnidadCanonica | null {
  return resolverUnidad(fila.pestana);
}

function leerColumna(fila: Celda[], columna: number | null): string {
  return columna === null ? "" : textoTalCual(fila[columna]);
}

function formatear(fecha: string): string {
  return `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`;
}

/**
 * Texto de OBSERVACIONES. Si la cabecera falta, es el primer texto justo después del TIP o una
 * columna más allá: entre medias puede haber una columna de numeración, que se ignora.
 */
function observacionesDeFila(fila: Celda[], columnas: Columnas): string {
  if (columnas.observaciones !== null) return textoTalCual(fila[columnas.observaciones]);
  for (const columna of [columnas.tip + 1, columnas.tip + 2]) {
    const celda = fila[columna];
    if (typeof celda === "string" && celda.trim()) return celda.trim();
  }
  return "";
}
