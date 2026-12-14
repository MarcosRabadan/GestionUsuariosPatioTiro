import { actividadDeFecha, compararActividades, type Actividad } from "../actividades/calendario";
import { bajasPorTip, deBajaEnActividad, type PeriodoDeBaja } from "../bajas/baja";
import type { CeldaAEscribir, HojaAEscribir } from "../libro/escritor-libro";
import { MESES } from "../libro/interpretacion/fechas";
import { UNIDADES } from "../libro/interpretacion/unidades";

/** Una Sesión guardada (del Excel o manual), con los datos actuales de su Agente. */
export interface SesionAExportar {
  tip: string;
  apellidos: string;
  nombre: string;
  empleo: string;
  /** `AAAA-MM-DD`. */
  fecha: string;
  practica: string;
  /** Código de la Unidad canónica. */
  unidad: string;
}

/** Una Convocatoria guardada; sin TIP es una plaza libre. */
export interface ConvocatoriaAExportar {
  tip: string | null;
  apellidos: string;
  nombre: string;
  empleo: string;
  fecha: string;
  practica: string;
  unidad: string | null;
}

/** Una Unidad con el CODIGO del Cuadrante y el Catálogo y los Presentes que valen. */
export interface UnidadAExportar {
  codigo: string;
  nombre: string;
  codigoCuadrante: string | null;
  catalogo: number | null;
  presentes: number | null;
}

export interface MesDelTitulo {
  mes: number;
  anio: number;
}

export interface EstadoAExportar {
  sesiones: SesionAExportar[];
  bajas: (PeriodoDeBaja & { tip: string })[];
  unidades: UnidadAExportar[];
  /** El Cuadrante del último mes importado, o `null` si no se sabe su mes. */
  cuadrante: { pestana: string; mes: MesDelTitulo; convocatorias: ConvocatoriaAExportar[] } | null;
  /** El Anexo de Extensible del último mes importado, o `null` si no lo había. */
  anexoExtensible: { mes: MesDelTitulo; convocatorias: ConvocatoriaAExportar[] } | null;
}

export const PESTANA_BUROCRATICO = "BUROCRATICO";
export const PESTANA_EXTENSIBLE = "EXTENSIBLE";

/** Cabecera de los Registros de Unidad y del Cuadrante, como en el Excel mensual. */
const CABECERA = ["FECHAS", "UNIDAD", "EMPLEO", "APELLIDOS", "NOMBRE", "TIP", "OBSERVACIONES"];
/** Columna informativa después de OBSERVACIONES: la importación no la lee. */
const COLUMNA_BAJA = "BAJA";
const CABECERA_UNIDADES = [null, "CODIGO", "CATALOGO", "PRESENTES"];
const CABECERA_ANEXO = ["Nº", "FECHAS", null, "UNIDAD", "EMPLEO", "APELLIDOS", "NOMBRE", "TIP"];
const TITULO_ANEXO = "JORNADAS ACTUALIZACION DEFENSA EXTENSIBLE";

/** Nombre de cada mes, el primero de `MESES` (SEPTIEMBRE y no SETIEMBRE). */
const NOMBRE_DE_MES = new Map<number, string>();
for (const [nombre, numero] of Object.entries(MESES)) {
  if (!NOMBRE_DE_MES.has(numero)) NOMBRE_DE_MES.set(numero, nombre);
}

/**
 * Las pestañas del Excel completo, con la misma estructura que el mensual para que la
 * importación lo pueda volver a leer: el Cuadrante, BUROCRATICO, una por Unidad y EXTENSIBLE.
 * Es puro: no sabe nada de la base de datos ni de la librería de Excel.
 */
export function hojasDelLibroCompleto(estado: EstadoAExportar): HojaAEscribir[] {
  const bajas = bajasPorTip(estado.bajas);
  const deBaja = (s: SesionAExportar, actividad: Actividad) =>
    deBajaEnActividad(bajas.get(s.tip) ?? [], actividad);
  const burocraticas = new Set(UNIDADES.filter((u) => u.burocratica).map((u) => u.codigo));

  const hojas: HojaAEscribir[] = [];
  if (estado.cuadrante) hojas.push(hojaDelCuadrante(estado.cuadrante, estado.unidades));
  hojas.push(
    registroDeUnidad(
      PESTANA_BUROCRATICO,
      "BUROCRÁTICO",
      estado.sesiones.filter((s) => burocraticas.has(s.unidad)),
      deBaja,
    ),
  );
  for (const unidad of UNIDADES.filter((u) => !u.burocratica)) {
    hojas.push(
      registroDeUnidad(
        unidad.codigo,
        unidad.nombre,
        estado.sesiones.filter((s) => s.unidad === unidad.codigo),
        deBaja,
      ),
    );
  }
  if (estado.anexoExtensible) hojas.push(hojaDelAnexo(estado.anexoExtensible));
  return hojas;
}

/**
 * Registro de Unidad: un bloque por Actividad, de la más antigua a la más reciente, cada uno con
 * su título y su cabecera, y una fila por Sesión ordenada por fecha.
 */
function registroDeUnidad(
  pestana: string,
  nombre: string,
  sesiones: SesionAExportar[],
  deBaja: (s: SesionAExportar, actividad: Actividad) => boolean,
): HojaAEscribir {
  const filas: CeldaAEscribir[][] = [[`JORNADAS PATIO/TIRO ${nombre}`]];
  const negrita = [0];

  const porActividad = new Map<string, { actividad: Actividad; sesiones: SesionAExportar[] }>();
  for (const sesion of sesiones) {
    const actividad = actividadDeFecha(sesion.fecha);
    if (!actividad) continue;
    const clave = `${actividad.anio}-${actividad.numero}`;
    const grupo = porActividad.get(clave) ?? { actividad, sesiones: [] };
    grupo.sesiones.push(sesion);
    porActividad.set(clave, grupo);
  }
  const bloques = [...porActividad.values()].sort((a, b) =>
    compararActividades(b.actividad, a.actividad),
  );

  for (const { actividad, sesiones: delBloque } of bloques) {
    filas.push([], [`${actividad.numero}ª ACTIVIDAD ${actividad.anio}`]);
    negrita.push(filas.length - 1);
    filas.push([...CABECERA, COLUMNA_BAJA]);
    negrita.push(filas.length - 1);
    for (const s of [...delBloque].sort(compararSesiones)) {
      filas.push([
        { fecha: s.fecha },
        s.unidad,
        s.empleo,
        s.apellidos,
        s.nombre,
        s.tip,
        s.practica,
        deBaja(s, actividad) ? COLUMNA_BAJA : null,
      ]);
    }
  }
  // Sin Sesiones, al menos la cabecera: la pestaña se sigue leyendo como Registro de Unidad.
  if (bloques.length === 0) {
    filas.push([...CABECERA, COLUMNA_BAJA]);
    negrita.push(filas.length - 1);
  }
  return { nombre: pestana, filas, negrita };
}

function compararSesiones(a: SesionAExportar, b: SesionAExportar): number {
  return (
    a.fecha.localeCompare(b.fecha) ||
    a.apellidos.localeCompare(b.apellidos) ||
    a.nombre.localeCompare(b.nombre) ||
    a.tip.localeCompare(b.tip) ||
    a.practica.localeCompare(b.practica)
  );
}

/**
 * El Cuadrante: título con el mes, las Convocatorias en su orden y la tabla de Unidades con el
 * Catálogo y los Presentes que valen.
 */
function hojaDelCuadrante(
  { pestana, mes, convocatorias }: NonNullable<EstadoAExportar["cuadrante"]>,
  unidades: UnidadAExportar[],
): HojaAEscribir {
  const filas: CeldaAEscribir[][] = [[`ANEXO II-${NOMBRE_DE_MES.get(mes.mes)} ${mes.anio}`]];
  const actividad = actividadDeFecha(primerDia(mes));
  if (actividad) {
    filas.push([
      `PERSONAL ASISTENTE JORNADAS PATIO/TIRO ${actividad.numero}ª ACTIVIDAD ${actividad.anio}`,
    ]);
  }
  const negrita = filas.map((_, i) => i);
  filas.push(CABECERA);
  negrita.push(filas.length - 1);
  for (const c of convocatorias) {
    filas.push([
      { fecha: c.fecha },
      c.unidad,
      c.tip ? c.empleo : null,
      c.tip ? c.apellidos : null,
      c.tip ? c.nombre : null,
      c.tip,
      c.practica,
    ]);
  }

  const conCifras = unidades.filter(
    (u) => u.codigoCuadrante !== null || u.catalogo !== null || u.presentes !== null,
  );
  if (conCifras.length > 0) {
    filas.push([], CABECERA_UNIDADES);
    negrita.push(filas.length - 1);
    for (const u of conCifras) {
      filas.push([u.nombre, codigoDelCuadrante(u.codigoCuadrante), u.catalogo, u.presentes]);
    }
    filas.push([
      "TOTAL",
      null,
      suma(conCifras.map((u) => u.catalogo)),
      suma(conCifras.map((u) => u.presentes)),
    ]);
    negrita.push(filas.length - 1);
  }
  return { nombre: pestana, filas, negrita };
}

/** El Anexo de Extensible: `Nº | FECHAS | (vacía) | UNIDAD | EMPLEO | APELLIDOS | NOMBRE | TIP`. */
function hojaDelAnexo({
  mes,
  convocatorias,
}: NonNullable<EstadoAExportar["anexoExtensible"]>): HojaAEscribir {
  const actividad = actividadDeFecha(primerDia(mes));
  const deActividad = actividad ? ` (${actividad.numero}ª ACTIVIDAD ${actividad.anio})` : "";
  const filas: CeldaAEscribir[][] = [
    [TITULO_ANEXO],
    [`${NOMBRE_DE_MES.get(mes.mes)} ${mes.anio}${deActividad}`],
    CABECERA_ANEXO,
  ];
  // Las del mes sin día van primero y con FECHAS vacía: debajo de una fecha cogerían esa.
  const sinDia = (c: ConvocatoriaAExportar) => c.fecha.length < 10;
  const ordenadas = [...convocatorias.filter(sinDia), ...convocatorias.filter((c) => !sinDia(c))];
  ordenadas.forEach((c, i) => {
    filas.push([
      i + 1,
      sinDia(c) ? null : { fecha: c.fecha },
      null,
      c.unidad,
      c.tip ? c.empleo : null,
      c.tip ? c.apellidos : null,
      c.tip ? c.nombre : null,
      c.tip,
    ]);
  });
  return { nombre: PESTANA_EXTENSIBLE, filas, negrita: [0, 1, 2] };
}

function primerDia({ mes, anio }: MesDelTitulo): string {
  return `${anio}-${String(mes).padStart(2, "0")}-01`;
}

/** El CODIGO de la tabla vuelve como número si lo era. */
function codigoDelCuadrante(codigo: string | null): string | number | null {
  if (codigo === null || codigo === "") return null;
  return /^\d+$/.test(codigo) ? Number(codigo) : codigo;
}

function suma(valores: (number | null)[]): number | null {
  const numeros = valores.filter((v): v is number => v !== null);
  return numeros.length ? numeros.reduce((a, b) => a + b, 0) : null;
}

/**
 * Mes del título que corresponde a unas Convocatorias guardadas sin él: el de la más reciente
 * (un Cuadrante puede empezar a finales del mes anterior, nunca seguir en el siguiente).
 */
export function mesDeConvocatorias(convocatorias: { fecha: string }[]): MesDelTitulo | null {
  const ultima = convocatorias
    .map((c) => c.fecha)
    .sort()
    .at(-1);
  return ultima ? { anio: Number(ultima.slice(0, 4)), mes: Number(ultima.slice(5, 7)) } : null;
}
