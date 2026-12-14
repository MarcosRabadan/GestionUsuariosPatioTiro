/**
 * TIP dudosos y Equivalencias de TIP. Es puro: recibe las Sesiones interpretadas, los Agentes
 * guardados y las decisiones ya tomadas, y no sabe nada de la base de datos.
 *
 * Regla de «mismo nombre»: apellidos y nombre unidos (así da igual cómo estén repartidos entre
 * las dos columnas) y comparados enteros, en mayúsculas, sin tildes, sin signos, con los espacios
 * colapsados y con `Mª` leído como `MARIA`. Un nombre vacío no se compara con nada. No hay
 * parecidos aproximados: `LOAISA COBOS` y `LOAISA COBAS` son nombres distintos.
 */

/** Lo mínimo de una Sesión que hace falta para detectar TIP dudosos. */
export interface SesionConAgente {
  tip: string;
  apellidos: string;
  nombre: string;
}

export interface AgenteGuardado {
  tip: string;
  apellidos: string;
  nombre: string;
}

/**
 * - `MISMO_NOMBRE`: el mismo nombre aparece con dos TIP distintos. Se decide si se fusionan
 *   (y cuál es el TIP correcto) o si son Agentes distintos.
 * - `MISMO_TIP`: el mismo TIP aparece con dos nombres distintos. Se decide si es el mismo Agente
 *   o si son distintos (y entonces hay que corregir el TIP en el Excel).
 */
export type TipoDeCasoDudoso = "MISMO_NOMBRE" | "MISMO_TIP";

/** Un TIP con un nombre, tal como aparece en el libro o entre los Agentes guardados. */
export interface IdentidadDeTip {
  tip: string;
  /** Tal como vienen la primera vez que aparecen. */
  apellidos: string;
  nombre: string;
  /** Sesiones del libro con este TIP y este nombre (0 si solo está guardado). */
  sesiones: number;
  /** Si ya hay un Agente guardado con este TIP. */
  guardado: boolean;
}

export interface CasoDudoso {
  /** Identifica el caso entre importaciones: con ella se recuerda la decisión. */
  clave: string;
  tipo: TipoDeCasoDudoso;
  identidades: [IdentidadDeTip, IdentidadDeTip];
}

export function nombreComparable(apellidos: string, nombre: string): string {
  return `${apellidos} ${nombre}`
    .toUpperCase()
    .replace(/\bM\s*\.?\s*[ªº]\.?/g, "MARIA ")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

/** Si dos nombres son «el mismo nombre» según la regla de arriba. */
export function mismoNombre(
  a: { apellidos: string; nombre: string },
  b: { apellidos: string; nombre: string },
): boolean {
  const comparable = nombreComparable(a.apellidos, a.nombre);
  return comparable !== "" && comparable === nombreComparable(b.apellidos, b.nombre);
}

/** Clave del caso `MISMO_NOMBRE` entre dos TIP: no depende del orden en que vengan. */
export function claveMismoNombre(tipA: string, tipB: string): string {
  return `MISMO_NOMBRE:${[tipA, tipB].sort().join("|")}`;
}

/** El TIP al que lleva un TIP siguiendo las Equivalencias (en cadena, sin colgarse en ciclos). */
export function resolverTip(tip: string, equivalencias: ReadonlyMap<string, string>): string {
  const vistos = new Set<string>();
  let actual = tip;
  while (equivalencias.has(actual) && !vistos.has(actual)) {
    vistos.add(actual);
    actual = equivalencias.get(actual)!;
  }
  return actual;
}

/**
 * Cambia el TIP erróneo de cada fila (Sesión o Convocatoria) por el del Agente al que
 * corresponde. Las plazas libres (`tip: null`) no cambian.
 */
export function aplicarEquivalencias<S extends { tip: string | null }>(
  sesiones: S[],
  equivalencias: ReadonlyMap<string, string>,
): S[] {
  if (equivalencias.size === 0) return sesiones;
  return sesiones.map((s) => {
    if (s.tip === null) return s;
    const tip = resolverTip(s.tip, equivalencias);
    return tip === s.tip ? s : { ...s, tip };
  });
}

/**
 * Casos dudosos del libro, también frente a los Agentes guardados. Un caso entre dos Agentes
 * guardados que no están en el libro no se pregunta. Los casos cuya clave está en `revisados`
 * ya se decidieron antes y no se vuelven a preguntar.
 */
export function detectarTipsDudosos(
  sesiones: SesionConAgente[],
  guardados: AgenteGuardado[],
  revisados: ReadonlySet<string>,
): CasoDudoso[] {
  const tipsGuardados = new Set(guardados.map((a) => a.tip));
  const identidades = new Map<string, IdentidadDeTip & { comparable: string }>();
  const anadir = (a: SesionConAgente, sesiones: number) => {
    const comparable = nombreComparable(a.apellidos, a.nombre);
    const clave = `${a.tip}|${comparable}`;
    const actual = identidades.get(clave);
    if (actual) {
      actual.sesiones += sesiones;
      return;
    }
    identidades.set(clave, {
      tip: a.tip,
      apellidos: a.apellidos,
      nombre: a.nombre,
      sesiones,
      guardado: tipsGuardados.has(a.tip),
      comparable,
    });
  };
  for (const sesion of sesiones) anadir(sesion, 1);
  for (const agente of guardados) anadir(agente, 0);

  const lista = [...identidades.values()];
  const casos = new Map<string, CasoDudoso>();
  for (let i = 0; i < lista.length; i++) {
    for (let j = i + 1; j < lista.length; j++) {
      const a = lista[i]!;
      const b = lista[j]!;
      if (a.sesiones === 0 && b.sesiones === 0) continue;
      let clave: string;
      let tipo: TipoDeCasoDudoso;
      if (a.tip !== b.tip && a.comparable && a.comparable === b.comparable) {
        tipo = "MISMO_NOMBRE";
        clave = claveMismoNombre(a.tip, b.tip);
      } else if (a.tip === b.tip && a.comparable && b.comparable) {
        tipo = "MISMO_TIP";
        clave = `${tipo}:${a.tip}|${[a.comparable, b.comparable].sort().join("|")}`;
      } else {
        continue;
      }
      if (revisados.has(clave) || casos.has(clave)) continue;
      casos.set(clave, { clave, tipo, identidades: [sinComparable(a), sinComparable(b)] });
    }
  }
  return [...casos.values()].sort((x, y) => x.clave.localeCompare(y.clave));
}

function sinComparable({
  comparable: _comparable,
  ...identidad
}: IdentidadDeTip & { comparable: string }): IdentidadDeTip {
  return identidad;
}
