import type { CampoDeAlta, Practica } from "@patio-tiro/api-types";

export const PRACTICAS: Practica[] = ["TIRO", "PATIO", "EXTENSIBLE"];

export const NOMBRE_PRACTICA: Record<Practica, string> = {
  TIRO: "Tiro",
  PATIO: "Patio",
  EXTENSIBLE: "Extensible",
};

export interface DatosDelFormulario {
  /** `AAAA-N`: año y número de la Actividad elegida. */
  actividad: string;
  tip: string;
  apellidos: string;
  nombre: string;
  empleo: string;
  unidad: string;
  practicas: Record<Practica, { marcada: boolean; fecha: string }>;
}

/** Campos que pueden llevar un error al lado. */
export type CampoDelFormulario = CampoDeAlta | "apellidos" | "nombre" | "unidad";
export type Errores = Partial<Record<CampoDelFormulario, string>>;

/** Lo que se comprueba antes de llamar a la API; las fechas las valida la API. */
export function validar(datos: DatosDelFormulario): Errores {
  const errores: Errores = {};
  if (!datos.tip.trim()) errores.tip = "El TIP es obligatorio";
  else if (!tipValido(datos.tip)) {
    errores.tip = "El TIP tiene que ser una letra, 5 dígitos y una letra (por ejemplo, Z58871S)";
  }
  if (!datos.apellidos.trim()) errores.apellidos = "Los apellidos son obligatorios";
  if (!datos.nombre.trim()) errores.nombre = "El nombre es obligatorio";
  if (!datos.unidad) errores.unidad = "Elige la Unidad";
  const marcadas = PRACTICAS.filter((p) => datos.practicas[p].marcada);
  if (marcadas.length === 0) errores.sesiones = "Marca al menos una Práctica";
  for (const practica of marcadas) {
    if (!datos.practicas[practica].fecha) {
      errores[practica] = `Pon la fecha del ${NOMBRE_PRACTICA[practica]}`;
    }
  }
  return errores;
}

/** Letra + 5 dígitos + letra, después de quitar guiones y espacios y pasar a mayúsculas. */
function tipValido(tip: string): boolean {
  return /^[A-Z]\d{5}[A-Z]$/.test(tip.toUpperCase().replace(/[\s-]/g, ""));
}
