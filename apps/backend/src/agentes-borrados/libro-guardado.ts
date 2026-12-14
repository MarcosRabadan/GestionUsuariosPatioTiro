import type { ConvocatoriaInterpretada } from "../libro/interpretacion/cuadrante";
import type {
  LibroInterpretado,
  SesionInterpretada,
} from "../libro/interpretacion/interpretar-libro";

/**
 * Lo que se guarda del último libro importado (`Importacion.libro`, en JSON): lo justo para
 * devolver a un Agente borrado sus Sesiones y Convocatorias del último Excel al recuperarlo.
 *
 * - Las Sesiones de los Registros de Unidad y las Convocatorias del Cuadrante (también las plazas
 *   libres, para poder reconstruir el Cuadrante más adelante), tal como salen de la
 *   interpretación.
 * - Con las Equivalencias de TIP que ya había al subirlo; las que se crean al confirmar se
 *   aplican al leerlo, junto con las que se creen después.
 * - Antes de quitar Agentes borrados y Sesiones eliminadas: esas correcciones se aplican al
 *   recuperar, con las que haya en ese momento.
 *
 * - La pestaña y el mes del Cuadrante y del Anexo de Extensible, para reconstruirlos al exportar
 *   el Excel completo (los libros guardados antes no los traen).
 *
 * No se guarda el fichero binario, ni los avisos, ni la tabla de Unidades del Cuadrante.
 */
export interface LibroGuardado {
  sesiones: SesionInterpretada[];
  convocatorias: ConvocatoriaInterpretada[];
  cuadrante?: PestanaGuardada | null;
  anexoExtensible?: PestanaGuardada | null;
}

/** Pestaña del Cuadrante o del Anexo de Extensible, con el mes de su título si lo dice. */
export interface PestanaGuardada {
  pestana: string;
  mes: { mes: number; anio: number } | null;
}

export function libroParaGuardar(libro: LibroInterpretado): string {
  const guardado: LibroGuardado = {
    sesiones: libro.sesiones,
    convocatorias: libro.cuadrante?.convocatorias ?? [],
    cuadrante: libro.cuadrante && { pestana: libro.cuadrante.pestana, mes: libro.cuadrante.mes },
    anexoExtensible: libro.anexoExtensible && {
      pestana: libro.anexoExtensible.pestana,
      mes: libro.anexoExtensible.mes,
    },
  };
  return JSON.stringify(guardado);
}

export function leerLibroGuardado(json: string | null | undefined): LibroGuardado {
  if (!json) return { sesiones: [], convocatorias: [] };
  const libro = JSON.parse(json) as Partial<LibroGuardado>;
  return {
    sesiones: libro.sesiones ?? [],
    convocatorias: libro.convocatorias ?? [],
    cuadrante: libro.cuadrante,
    anexoExtensible: libro.anexoExtensible,
  };
}

/** Una Sesión manual de un Agente borrado, guardada para devolvérsela al recuperarlo. */
export interface SesionManualGuardada {
  fecha: string;
  practica: string;
  unidadCodigo: string;
}
