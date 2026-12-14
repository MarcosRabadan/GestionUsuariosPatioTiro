/** Valor de una celda tal como lo da el libro: texto, número de serie, booleano o vacía. */
export type Celda = string | number | boolean | null;

/**
 * Una pestaña del libro, sin saber nada del dominio. `filas[0]` es la fila 1 del Excel y
 * cada fila empieza en la columna A, así que la posición de una celda es la del Excel.
 */
export interface Pestana {
  nombre: string;
  filas: Celda[][];
}
