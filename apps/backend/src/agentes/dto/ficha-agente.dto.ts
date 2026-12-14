import { ApiProperty } from "@nestjs/swagger";
import { ActividadDto, UnidadDto } from "../../actividades/dto/actividad.dto";
import { DatoEditadoDto } from "./editar-datos.dto";

export const ORIGENES_DE_SESION = ["EXCEL", "MANUAL"] as const;

export class SesionDeFichaDto {
  @ApiProperty({ description: "Identifica la Sesión al eliminarla o modificarla" })
  id!: number;

  @ApiProperty({ example: "2026-11-30" })
  fecha!: string;

  @ApiProperty({ enum: ["TIRO", "PATIO", "EXTENSIBLE"], example: "TIRO" })
  practica!: string;

  @ApiProperty({ type: UnidadDto, description: "Unidad en la que hizo la Sesión" })
  unidad!: UnidadDto;

  @ApiProperty({
    enum: ORIGENES_DE_SESION,
    enumName: "OrigenDeSesion",
    description: "EXCEL: sale del Excel. MANUAL: Sesión manual, ninguna importación la toca",
  })
  origen!: (typeof ORIGENES_DE_SESION)[number];
}

/** Sesión que la persona ha eliminado: las importaciones no la vuelven a meter. */
export class SesionEliminadaDto {
  @ApiProperty({ description: "Identifica la Sesión eliminada al recuperarla" })
  id!: number;

  @ApiProperty({ example: "2026-11-30" })
  fecha!: string;

  @ApiProperty({ enum: ["TIRO", "PATIO", "EXTENSIBLE"], example: "TIRO" })
  practica!: string;

  @ApiProperty({ type: UnidadDto, description: "Unidad de la Sesión que se eliminó" })
  unidad!: UnidadDto;
}

export class SesionesDeActividadDto {
  @ApiProperty({ type: ActividadDto })
  actividad!: ActividadDto;

  @ApiProperty({ type: [SesionDeFichaDto], description: "De la más antigua a la más reciente" })
  sesiones!: SesionDeFichaDto[];
}

export class FichaAgenteDto {
  @ApiProperty({ example: "Z58871S" })
  tip!: string;

  @ApiProperty()
  apellidos!: string;

  @ApiProperty()
  nombre!: string;

  @ApiProperty({ description: "Empleo: el del Excel o, si está corregido a mano, el corregido" })
  empleo!: string;

  @ApiProperty({
    type: [DatoEditadoDto],
    description:
      "Apellidos, nombre o Empleo corregidos a mano («editado»), con su valor del Excel. Las importaciones no los cambian",
  })
  datosEditados!: DatoEditadoDto[];

  @ApiProperty({
    type: UnidadDto,
    nullable: true,
    description: "Unidad actual: la de su Sesión más reciente",
  })
  unidad!: UnidadDto | null;

  @ApiProperty({
    type: [SesionesDeActividadDto],
    description: "Sus Sesiones agrupadas por Actividad, de la más reciente a la más antigua",
  })
  actividades!: SesionesDeActividadDto[];

  @ApiProperty({
    type: [SesionEliminadaDto],
    description: "Sus Sesiones eliminadas, por fecha. Se pueden recuperar",
  })
  sesionesEliminadas!: SesionEliminadaDto[];

  @ApiProperty({
    type: [String],
    example: ["2027-01-15"],
    description: "Fechas en las que está convocado a Extensible según el último Excel, por fecha",
  })
  convocadoAExtensible!: string[];
}
