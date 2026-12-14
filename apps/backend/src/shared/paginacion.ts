import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, Max, Min } from "class-validator";

/** Agentes por página si no se pide otra cosa. */
export const POR_PAGINA = 20;

/** Tope de `porPagina`, para que nadie pida la lista entera de golpe. */
export const MAX_POR_PAGINA = 500;

export interface Paginacion {
  /** Desde 1. */
  pagina?: number;
  porPagina?: number;
}

export interface Pagina<T> {
  items: T[];
  /** Elementos de la lista entera (ya filtrada), no solo de la página. */
  total: number;
  /** La página devuelta: si se pide una más allá de la última, la última. */
  pagina: number;
  porPagina: number;
}

/**
 * Corta una lista ya filtrada y ordenada. Se aplica al final, al construir la respuesta: los
 * totales y las exportaciones trabajan con la lista entera.
 */
export function paginar<T>(
  items: T[],
  { pagina = 1, porPagina = POR_PAGINA }: Paginacion = {},
): Pagina<T> {
  const total = items.length;
  const ultima = Math.max(1, Math.ceil(total / porPagina));
  const actual = Math.min(Math.max(1, pagina), ultima);
  const desde = (actual - 1) * porPagina;
  return { items: items.slice(desde, desde + porPagina), total, pagina: actual, porPagina };
}

/** Parámetros de consulta de una lista paginada. */
export class PaginacionDto {
  @ApiPropertyOptional({ minimum: 1, default: 1, description: "Página, desde 1" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_POR_PAGINA,
    default: POR_PAGINA,
    description: "Elementos por página",
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_POR_PAGINA)
  porPagina?: number;
}

/** Datos de la página en una respuesta paginada. */
export class PaginaDto {
  @ApiProperty({
    example: 132,
    description: "Elementos de la lista filtrada, en todas las páginas",
  })
  total!: number;

  @ApiProperty({ example: 1, description: "Página devuelta, desde 1" })
  pagina!: number;

  @ApiProperty({ example: POR_PAGINA, description: "Elementos por página" })
  porPagina!: number;
}
