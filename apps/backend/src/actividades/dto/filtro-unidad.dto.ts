import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, MaxLength } from "class-validator";

/** Filtro de Unidad de la exportación de Pendientes. */
export class FiltroUnidadDto {
  @ApiPropertyOptional({
    example: "NUS",
    description: "Código de la Unidad actual del Agente en la Actividad consultada",
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  unidad?: string;
}
