import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, MaxLength } from "class-validator";
import { ActividadDto, UnidadDto } from "../../actividades/dto/actividad.dto";
import { PaginaDto, PaginacionDto } from "../../shared/paginacion";

export class AgenteSinSesionesDto {
  @ApiProperty({ example: "Z58871S" })
  tip!: string;

  @ApiProperty()
  apellidos!: string;

  @ApiProperty()
  nombre!: string;

  @ApiProperty({ description: "Empleo tal como viene en el Excel" })
  empleo!: string;

  @ApiProperty({
    type: UnidadDto,
    description: "Unidad actual: la de su Sesión más reciente en las Actividades anteriores",
  })
  unidad!: UnidadDto;

  @ApiProperty({ type: ActividadDto, description: "Última Actividad anterior con Sesiones" })
  ultimaActividad!: ActividadDto;

  @ApiProperty({ example: "2026-03-12", description: "Fecha de su Sesión más reciente" })
  ultimaSesion!: string;
}

/** `total`, `pagina` y `porPagina` son de `agentes`; `deBaja` llega siempre entero. */
export class SinSesionesDto extends PaginaDto {
  @ApiProperty({ type: ActividadDto })
  actividad!: ActividadDto;

  @ApiProperty({
    type: [UnidadDto],
    description: "Unidades de todos los Agentes Sin Sesiones (los de baja incluidos), sin filtrar",
  })
  unidades!: UnidadDto[];

  @ApiProperty({
    type: [AgenteSinSesionesDto],
    description: "Sin Sesiones de la página, por Unidad y apellidos",
  })
  agentes!: AgenteSinSesionesDto[];

  @ApiProperty({
    type: [AgenteSinSesionesDto],
    description:
      "Agentes sin Sesiones en la Actividad que tienen una Baja que la afecta: no son Sin Sesiones",
  })
  deBaja!: AgenteSinSesionesDto[];
}

export class FiltrosSinSesionesDto extends PaginacionDto {
  @ApiPropertyOptional({ example: "NUS", description: "Código de la Unidad actual del Agente" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  unidad?: string;
}
