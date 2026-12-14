import { ApiProperty } from "@nestjs/swagger";
import { nombreDeActividad, type Actividad } from "../calendario";
import { PaginaDto } from "../../shared/paginacion";
import type { PracticaObligatoria } from "../estado-actividad";

export class ActividadDto {
  @ApiProperty({ example: 2026 })
  anio!: number;

  @ApiProperty({ enum: [1, 2], example: 2 })
  numero!: 1 | 2;

  @ApiProperty({ example: "2ª Actividad 2026" })
  nombre!: string;

  static from(actividad: Actividad): ActividadDto {
    return { anio: actividad.anio, numero: actividad.numero, nombre: nombreDeActividad(actividad) };
  }
}

export class UnidadDto {
  @ApiProperty({ example: "CINOLOGICO" })
  codigo!: string;

  @ApiProperty({ example: "CINOLÓGICO" })
  nombre!: string;

  @ApiProperty({ description: "Si es Burocrática (su única Práctica obligatoria es el tiro)" })
  burocratica!: boolean;
}

export class ConvocadoDto {
  @ApiProperty({ example: "2027-01-12" })
  fecha!: string;

  @ApiProperty({ enum: ["TIRO", "PATIO"], enumName: "PracticaObligatoria" })
  practica!: PracticaObligatoria;
}

export class EstadoAgenteDto {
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
    description: "Unidad actual en la Actividad: la de su Sesión más reciente dentro de ella",
  })
  unidad!: UnidadDto;

  @ApiProperty({
    type: String,
    nullable: true,
    example: "2026-11-30",
    description: "Fecha del tiro en la Actividad",
  })
  tiro!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: "2026-12-02",
    description: "Fecha del patio en la Actividad",
  })
  patio!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: "2026-12-04",
    description: "Fecha del Extensible en la Actividad. No cuenta para cumplir",
  })
  extensible!: string | null;

  @ApiProperty({
    enum: ["TIRO", "PATIO"],
    enumName: "PracticaObligatoria",
    isArray: true,
    description: "Prácticas obligatorias que le faltan (el Extensible no cuenta). Vacío si cumple",
  })
  faltan!: PracticaObligatoria[];

  @ApiProperty({
    description:
      "Si ha hecho todas sus Prácticas obligatorias; si no, y no está de baja, es Pendiente",
  })
  cumple!: boolean;

  @ApiProperty({
    description:
      "Si tiene una Baja que afecta a la Actividad: no es Pendiente aunque le falte algo y no cuenta en las cifras",
  })
  deBaja!: boolean;

  @ApiProperty({
    type: [ConvocadoDto],
    description:
      "Convocatorias del Cuadrante en la Actividad a Prácticas que le faltan. No son Sesiones hechas",
  })
  convocatorias!: ConvocadoDto[];

  @ApiProperty({
    type: [String],
    example: ["2027-01-15"],
    description:
      "Fechas en las que está convocado a Extensible en la Actividad (Anexo de Extensible), aunque cumpla",
  })
  convocadoAExtensible!: string[];
}

export class TotalUnidadDto {
  @ApiProperty({ type: UnidadDto })
  unidad!: UnidadDto;

  @ApiProperty({
    description:
      "Agentes de la Unidad que cumplen en la Actividad, sin contar a los que están de baja",
  })
  cumplen!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: "Agentes en activo, según el último Cuadrante",
  })
  presentes!: number | null;

  @ApiProperty({ type: Number, nullable: true, description: "Puestos, según el último Cuadrante" })
  catalogo!: number | null;
}

/** `total`, `pagina` y `porPagina` son de `agentes`; `unidades` y `totales`, de toda la Actividad. */
export class EstadoActividadDto extends PaginaDto {
  @ApiProperty({ type: ActividadDto })
  actividad!: ActividadDto;

  @ApiProperty({
    type: [UnidadDto],
    description: "Unidades actuales de todos los Agentes de la Actividad, sin aplicar los filtros",
  })
  unidades!: UnidadDto[];

  @ApiProperty({
    type: [TotalUnidadDto],
    description: "Por Unidad, los Agentes que cumplen frente a sus Presentes y su Catálogo",
  })
  totales!: TotalUnidadDto[];

  @ApiProperty({
    type: [EstadoAgenteDto],
    description: "Agentes de la página que pasan los filtros, por Unidad y apellidos",
  })
  agentes!: EstadoAgenteDto[];
}
