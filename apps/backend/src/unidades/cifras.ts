/** Las dos cifras de una Unidad que la persona puede corregir. */
export const CIFRAS = ["catalogo", "presentes"] as const;
export type Cifra = (typeof CIFRAS)[number];

/** Catálogo y Presentes de una Unidad tal como se guardan: el valor del Excel y el corregido. */
export interface CifrasGuardadas {
  catalogo: number | null;
  presentes: number | null;
  catalogoCorregido: number | null;
  presentesCorregido: number | null;
}

/** Una cifra con sus dos valores y el que vale. */
export interface ValorDeCifra {
  excel: number | null;
  corregido: number | null;
  vale: number | null;
  editado: boolean;
}

/** Vale el valor corregido a mano si existe y, si no, el del Excel. */
export function valorDeCifra(excel: number | null, corregido: number | null): ValorDeCifra {
  return { excel, corregido, vale: corregido ?? excel, editado: corregido !== null };
}

/**
 * El Catálogo y los Presentes que valen de una Unidad. Todo lo que lee estas cifras pasa por
 * aquí, para que una corrección a mano mande siempre sobre el Excel.
 */
export function cifrasQueValen(unidad: CifrasGuardadas): {
  catalogo: number | null;
  presentes: number | null;
} {
  return {
    catalogo: valorDeCifra(unidad.catalogo, unidad.catalogoCorregido).vale,
    presentes: valorDeCifra(unidad.presentes, unidad.presentesCorregido).vale,
  };
}
