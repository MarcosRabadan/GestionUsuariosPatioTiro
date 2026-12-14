import { ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { PaginacionDto } from "../../shared/paginacion";
import { PRACTICAS, type PracticaDeSesion } from "../../sesiones/dto/sesion-manual.dto";

/** Filtros de la lista de la Actividad, que se combinan entre ellos, y la página. */
export class FiltrosEstadoDto extends PaginacionDto {
  @ApiPropertyOptional({
    example: "NUS",
    description: "Código de la Unidad actual del Agente en la Actividad consultada",
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  unidad?: string;

  @ApiPropertyOptional({ description: "Solo los Agentes Pendientes" })
  @IsOptional()
  @Transform(({ value }) => (value === "true" ? true : value === "false" ? false : value))
  @IsBoolean()
  soloPendientes?: boolean;

  @ApiPropertyOptional({
    example: "garcía",
    description: "Apellidos, nombre o TIP; sin importar tildes ni mayúsculas",
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  buscar?: string;
}

/** Los filtros de una Actividad: además, la pestaña de la Práctica hecha. */
export class FiltrosEstadoActividadDto extends FiltrosEstadoDto {
  @ApiPropertyOptional({
    enum: PRACTICAS,
    enumName: "Practica",
    description: "Solo los Agentes que han hecho esta Práctica en la Actividad",
  })
  @IsOptional()
  @IsIn(PRACTICAS, { message: "La Práctica tiene que ser TIRO, PATIO o EXTENSIBLE" })
  hecha?: PracticaDeSesion;
}
