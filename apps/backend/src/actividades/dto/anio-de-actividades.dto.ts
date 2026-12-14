import { ApiProperty } from "@nestjs/swagger";
import { PaginaDto } from "../../shared/paginacion";
import type { SituacionEnActividad } from "../anio-de-actividades";
import type { PracticaObligatoria } from "../estado-actividad";
import { ActividadDto, UnidadDto } from "./actividad.dto";

export class EnActividadDto {
  @ApiProperty({
    enum: ["CUMPLE", "PENDIENTE", "SIN_SESIONES", "DE_BAJA"],
    enumName: "SituacionEnActividad",
    description:
      "Cumple, Pendiente, sin Sesiones en la Actividad o de baja en ella (la Baja manda sobre lo demás)",
  })
  situacion!: SituacionEnActividad;

  @ApiProperty({
    enum: ["TIRO", "PATIO"],
    enumName: "PracticaObligatoria",
    isArray: true,
    description: "Prácticas obligatorias que le faltan si es Pendiente; vacío en otro caso",
  })
  faltan!: PracticaObligatoria[];
}

export class AgenteDelAnioDto {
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
    description: "Unidad de su Sesión más reciente del año: la de la 2ª si tiene Sesiones en ella",
  })
  unidad!: UnidadDto;

  @ApiProperty({ type: EnActividadDto, description: "Cómo quedó en la 1ª Actividad" })
  primera!: EnActividadDto;

  @ApiProperty({ type: EnActividadDto, description: "Cómo quedó en la 2ª Actividad" })
  segunda!: EnActividadDto;
}

export class TotalDelAnioUnidadDto {
  @ApiProperty({ type: UnidadDto })
  unidad!: UnidadDto;

  @ApiProperty({ description: "Agentes que cumplen la 1ª Actividad, sin contar los de baja" })
  cumplenPrimera!: number;

  @ApiProperty({ description: "Agentes que cumplen la 2ª Actividad, sin contar los de baja" })
  cumplenSegunda!: number;

  @ApiProperty({ description: "Agentes que cumplen la 1ª y la 2ª Actividad" })
  cumplenAmbas!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: "Agentes en activo, según el último Cuadrante",
  })
  presentes!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: "Puestos, según el último Cuadrante" })
  catalogo!: number | null;
}

/** `total`, `pagina` y `porPagina` son de `agentes`; `unidades` y `totales`, del año entero. */
export class AnioDeActividadesDto extends PaginaDto {
  @ApiProperty({ example: 2026 })
  anio!: number;

  @ApiProperty({ example: "Total 2026" })
  nombre!: string;

  @ApiProperty({ type: ActividadDto })
  primera!: ActividadDto;

  @ApiProperty({ type: ActividadDto })
  segunda!: ActividadDto;

  @ApiProperty({
    type: [UnidadDto],
    description: "Unidades de todos los Agentes del año, sin aplicar los filtros",
  })
  unidades!: UnidadDto[];

  @ApiProperty({
    type: [TotalDelAnioUnidadDto],
    description: "Por Unidad, los que cumplen la 1ª, la 2ª y las dos frente a sus Presentes",
  })
  totales!: TotalDelAnioUnidadDto[];

  @ApiProperty({
    type: [AgenteDelAnioDto],
    description: "Agentes de la página que pasan los filtros, por Unidad y apellidos",
  })
  agentes!: AgenteDelAnioDto[];
}
