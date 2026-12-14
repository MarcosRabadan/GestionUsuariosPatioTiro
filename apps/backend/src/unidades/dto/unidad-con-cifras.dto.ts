import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, IsOptional, Max, Min } from "class-validator";
import { valorDeCifra, type CifrasGuardadas, type ValorDeCifra } from "../cifras";

/** Catálogo o Presentes de una Unidad: el valor del Excel, el corregido y el que vale. */
export class CifraDto implements ValorDeCifra {
  @ApiProperty({ type: Number, nullable: true, description: "Según el último Cuadrante" })
  excel!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: "Corregido a mano, si lo está" })
  corregido!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: "El corregido si existe y, si no, el del Excel",
  })
  vale!: number | null;

  @ApiProperty({ description: "Si hay un valor corregido a mano" })
  editado!: boolean;
}

/** Unidad con su código del Cuadrante, su Catálogo y sus Presentes. */
export class UnidadConCifrasDto {
  @ApiProperty({ example: "NUS" })
  codigo!: string;

  @ApiProperty({ example: "NUS" })
  nombre!: string;

  @ApiProperty()
  burocratica!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "CODIGO de la tabla de Unidades del Cuadrante",
  })
  codigoCuadrante!: string | null;

  @ApiProperty({ type: CifraDto, description: "Puestos" })
  catalogo!: CifraDto;

  @ApiProperty({ type: CifraDto, description: "Agentes en activo" })
  presentes!: CifraDto;

  static from(
    unidad: CifrasGuardadas & {
      codigo: string;
      nombre: string;
      burocratica: boolean;
      codigoCuadrante: string | null;
    },
  ): UnidadConCifrasDto {
    return {
      codigo: unidad.codigo,
      nombre: unidad.nombre,
      burocratica: unidad.burocratica,
      codigoCuadrante: unidad.codigoCuadrante,
      catalogo: valorDeCifra(unidad.catalogo, unidad.catalogoCorregido),
      presentes: valorDeCifra(unidad.presentes, unidad.presentesCorregido),
    };
  }
}

/** Corrección a mano del Catálogo o de los Presentes. Lo que no se manda no cambia. */
export class CorregirUnidadDto {
  @ApiPropertyOptional({ minimum: 0, example: 94 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  catalogo?: number;

  @ApiPropertyOptional({ minimum: 0, example: 76 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  presentes?: number;
}
