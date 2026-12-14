/** Los datos de un Agente que la persona puede corregir a mano («Editar datos»). */
export const CAMPOS_EDITABLES = ["apellidos", "nombre", "empleo"] as const;
export type CampoEditable = (typeof CAMPOS_EDITABLES)[number];

export type DatosDeAgente = Record<CampoEditable, string>;

/**
 * Datos de un Agente tal como se guardan: el valor que vale de cada campo y, si está corregido a
 * mano, su valor del Excel (`null` si no está corregido).
 */
export type DatosGuardados = DatosDeAgente & {
  apellidosExcel: string | null;
  nombreExcel: string | null;
  empleoExcel: string | null;
};

type CampoDelExcel = `${CampoEditable}Excel`;

/** Un campo corregido a mano y su valor del Excel. */
export interface DatoEditado {
  campo: CampoEditable;
  excel: string;
}

const delExcel = (campo: CampoEditable): CampoDelExcel => `${campo}Excel`;

/** Los campos corregidos a mano, en el orden de `CAMPOS_EDITABLES`. */
export function datosEditados(agente: DatosGuardados): DatoEditado[] {
  return CAMPOS_EDITABLES.flatMap((campo) => {
    const excel = agente[delExcel(campo)];
    return excel === null ? [] : [{ campo, excel }];
  });
}

/**
 * Lo que una importación cambia de un Agente que ya existe: en un campo corregido a mano solo
 * su valor del Excel; en los demás, el valor que vale. Si el libro trae justo el valor corregido
 * (por ejemplo, al volver a importar el Excel completo), el valor del Excel se queda como estaba.
 */
export function datosDeImportacion(
  agente: DatosGuardados | null,
  delLibro: DatosDeAgente,
): Partial<DatosGuardados> {
  const datos: Partial<DatosGuardados> = {};
  for (const campo of CAMPOS_EDITABLES) {
    if (!agente || agente[delExcel(campo)] === null) datos[campo] = delLibro[campo];
    else if (!iguales(delLibro[campo], agente[campo])) datos[delExcel(campo)] = delLibro[campo];
  }
  return datos;
}

/**
 * Lo que cambia al corregir a mano. Lo que no se manda, o se manda igual que está (sin mirar
 * mayúsculas ni espacios de más), no cambia. Corregir al valor del Excel deshace la corrección;
 * el primer cambio de un campo guarda aparte su valor del Excel (en un Agente manual, el
 * valor con que se dio de alta: así, si un Excel lo trae después, la corrección sigue mandando).
 */
export function datosCorregidos(
  agente: DatosGuardados,
  correccion: Partial<DatosDeAgente>,
): Partial<DatosGuardados> {
  const datos: Partial<DatosGuardados> = {};
  for (const campo of CAMPOS_EDITABLES) {
    const nuevo = correccion[campo];
    if (nuevo === undefined || iguales(nuevo, agente[campo])) continue;
    const excel = agente[delExcel(campo)];
    if (excel !== null && iguales(nuevo, excel)) {
      datos[campo] = excel;
      datos[delExcel(campo)] = null;
    } else {
      datos[campo] = nuevo;
      if (excel === null) datos[delExcel(campo)] = agente[campo];
    }
  }
  return datos;
}

/** Los apellidos y nombre con que el Excel conoce al Agente, aunque estén corregidos a mano. */
export function nombreDelExcel(agente: {
  apellidos: string;
  nombre: string;
  apellidosExcel: string | null;
  nombreExcel: string | null;
}): { apellidos: string; nombre: string } {
  return {
    apellidos: agente.apellidosExcel ?? agente.apellidos,
    nombre: agente.nombreExcel ?? agente.nombre,
  };
}

/** Mismo texto sin mirar mayúsculas ni espacios de más. */
function iguales(a: string, b: string): boolean {
  const comparable = (t: string) => t.trim().replace(/\s+/g, " ").toLocaleUpperCase("es");
  return comparable(a) === comparable(b);
}

/** Deshace la corrección de un campo: vuelve a valer su valor del Excel. */
export function volverAlExcel(
  agente: DatosGuardados,
  campo: CampoEditable,
): Partial<DatosGuardados> {
  const excel = agente[delExcel(campo)];
  if (excel === null) return {};
  return { [campo]: excel, [delExcel(campo)]: null };
}
