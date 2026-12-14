import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsArray, IsIn, IsOptional, IsString, ValidateNested } from "class-validator";

/** Cuerpo de la subida: el libro de Excel del mes. */
export class SubirImportacionDto {
  @ApiProperty({ type: "string", format: "binary", description: "Libro de Excel (.xls o .xlsx)" })
  fichero!: unknown;
}

/** Fila del Excel con TIP que no se ha convertido en Sesiones, y por qué. */
export class AvisoImportacionDto {
  @ApiProperty({ description: "Pestaña del Excel" })
  pestana!: string;

  @ApiProperty({ description: "Fila del Excel, desde 1" })
  fila!: number;

  @ApiProperty({ description: "Por qué no se ha tenido en cuenta" })
  motivo!: string;
}

/** Sesiones leídas de cada Práctica. */
export class SesionesPorPracticaDto {
  @ApiProperty()
  tiro!: number;

  @ApiProperty()
  patio!: number;

  @ApiProperty()
  extensible!: number;
}

/** Mes y año del Cuadrante. */
export class MesCuadranteDto {
  @ApiProperty({ description: "1-12" })
  mes!: number;

  @ApiProperty()
  anio!: number;
}

/** Sesión que se perdería al confirmar, con el Agente que la tiene guardada. */
export class SesionCambiadaDto {
  @ApiProperty()
  tip!: string;

  @ApiProperty()
  apellidos!: string;

  @ApiProperty()
  nombre!: string;

  @ApiProperty({ description: "AAAA-MM-DD" })
  fecha!: string;

  @ApiProperty({ enum: ["TIRO", "PATIO", "EXTENSIBLE"], enumName: "Practica" })
  practica!: "TIRO" | "PATIO" | "EXTENSIBLE";
}

/**
 * Cambios en las Sesiones respecto a las guardadas, si se confirma la importación. Cada Sesión
 * se identifica por TIP, fecha y Práctica. Se calcula al subir, con las Equivalencias de TIP ya
 * guardadas: las decisiones sobre los TIP dudosos que se tomen al confirmar no se reflejan.
 */
export class CambiosImportacionDto {
  @ApiProperty({ description: "Sesiones nuevas que no estaban guardadas" })
  anadidas!: number;

  @ApiProperty({ description: "Sesiones guardadas que ya no vienen (o vienen anuladas)" })
  desaparecen!: number;

  @ApiProperty({ description: "Sesiones guardadas que siguen viniendo" })
  seMantienen!: number;

  @ApiProperty({ type: [SesionCambiadaDto], description: "Las que desaparecen, por fecha" })
  sesionesQueDesaparecen!: SesionCambiadaDto[];
}

/**
 * Filas del Excel que no se guardan por una corrección a mano, para que no parezca que faltan
 * datos.
 */
export class IgnoradasImportacionDto {
  @ApiProperty({ description: "Sesiones de Agentes borrados que el Excel sigue trayendo" })
  agentesBorrados!: number;

  @ApiProperty({
    description: "Sesiones que la persona eliminó a mano y que el Excel sigue trayendo",
  })
  sesionesEliminadas!: number;
}

/** Importación subida y ya interpretada, a la espera de que la persona la confirme. */
export class ImportacionPendienteDto {
  @ApiProperty({ description: "Identificador para confirmarla" })
  id!: string;

  @ApiProperty()
  nombreFichero!: string;

  @ApiProperty({ description: "Sesiones que se han leído" })
  sesiones!: number;

  @ApiProperty({ description: "Agentes distintos en esas Sesiones" })
  agentes!: number;

  @ApiProperty({ type: SesionesPorPracticaDto })
  porPractica!: SesionesPorPracticaDto;

  @ApiProperty({ type: [String], description: "Pestañas leídas como Registro de Unidad" })
  registrosDeUnidad!: string[];

  @ApiProperty({
    type: [AvisoImportacionDto],
    description: "Filas con TIP que no se han tenido en cuenta",
  })
  avisos!: AvisoImportacionDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: "Pestaña leída como Cuadrante, o null si el libro no lo trae",
  })
  cuadrante!: string | null;

  @ApiProperty({
    type: MesCuadranteDto,
    nullable: true,
    description: "Mes y año del Cuadrante, o null si no los trae o no hay Cuadrante",
  })
  mesCuadrante!: MesCuadranteDto | null;

  @ApiProperty({ description: "Agentes convocados en el Cuadrante" })
  convocatorias!: number;

  @ApiProperty({ description: "Plazas libres del Cuadrante (filas sin Agente)" })
  plazasLibres!: number;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "Pestaña leída como Anexo de Extensible, o null si el libro no la trae",
  })
  anexoExtensible!: string | null;

  @ApiProperty({ description: "Convocados a Extensible en el Anexo de Extensible" })
  convocadosExtensible!: number;

  @ApiProperty({ description: "Plazas libres del Anexo de Extensible (filas sin Agente)" })
  plazasLibresExtensible!: number;

  @ApiProperty({
    type: () => [TipDudosoDto],
    description: "Casos en los que dos TIP podrían ser el mismo Agente, aún sin decidir",
  })
  tipsDudosos!: TipDudosoDto[];

  @ApiProperty({ type: IgnoradasImportacionDto })
  ignoradas!: IgnoradasImportacionDto;

  @ApiProperty({ type: CambiosImportacionDto })
  cambios!: CambiosImportacionDto;
}

/** Importación confirmada, tal como queda guardada. */
export class ImportacionGuardadaDto {
  @ApiProperty({ format: "date-time" })
  fecha!: string;

  @ApiProperty()
  nombreFichero!: string;

  @ApiProperty({ description: "Sesiones guardadas" })
  sesiones!: number;
}

/** La última importación confirmada, o null si todavía no hay ninguna. */
export class UltimaImportacionDto {
  @ApiProperty({ type: ImportacionGuardadaDto, nullable: true })
  importacion!: ImportacionGuardadaDto | null;
}

/** Importación confirmada y guardada. */
export class ImportacionDto {
  @ApiProperty()
  id!: number;

  @ApiProperty({ format: "date-time" })
  fecha!: string;

  @ApiProperty()
  nombreFichero!: string;

  @ApiProperty({ description: "Sesiones guardadas" })
  sesiones!: number;

  @ApiProperty({ description: "Equivalencias de TIP creadas al confirmar" })
  equivalenciasCreadas!: number;
}

/** Un TIP con un nombre que entra en conflicto en un caso dudoso. */
export class IdentidadTipDto {
  @ApiProperty({ example: "F88742X" })
  tip!: string;

  @ApiProperty({ description: "Tal como vienen la primera vez que aparecen" })
  apellidos!: string;

  @ApiProperty()
  nombre!: string;

  @ApiProperty({ description: "Sesiones del libro con este TIP y este nombre (0: solo guardado)" })
  sesiones!: number;

  @ApiProperty({ description: "Si ya hay un Agente guardado con este TIP" })
  guardado!: boolean;
}

export const TIPOS_DE_TIP_DUDOSO = ["MISMO_NOMBRE", "MISMO_TIP"] as const;
export type TipoDeTipDudoso = (typeof TIPOS_DE_TIP_DUDOSO)[number];

/** Caso en el que dos TIP podrían ser el mismo Agente. La persona decide antes de confirmar. */
export class TipDudosoDto {
  @ApiProperty({ description: "Identifica el caso al enviar la decisión" })
  id!: string;

  @ApiProperty({
    enum: TIPOS_DE_TIP_DUDOSO,
    enumName: "TipoDeTipDudoso",
    description: "MISMO_NOMBRE: un nombre con dos TIP. MISMO_TIP: un TIP con dos nombres",
  })
  tipo!: TipoDeTipDudoso;

  @ApiProperty({ type: [IdentidadTipDto], description: "Siempre dos" })
  identidades!: IdentidadTipDto[];
}

export const DECISIONES_DE_TIP_DUDOSO = ["FUSIONAR", "DISTINTOS", "MISMO_AGENTE"] as const;
export type DecisionDeTipDudoso = (typeof DECISIONES_DE_TIP_DUDOSO)[number];

/**
 * Lo que la persona decide en un caso dudoso:
 * - MISMO_NOMBRE: FUSIONAR (con `tipCorrecto`; el otro TIP es el erróneo) o DISTINTOS.
 * - MISMO_TIP: MISMO_AGENTE o DISTINTOS.
 */
export class DecisionTipDudosoDto {
  @ApiProperty({ description: "`id` del caso dudoso" })
  @IsString()
  caso!: string;

  @ApiProperty({ enum: DECISIONES_DE_TIP_DUDOSO, enumName: "DecisionDeTipDudoso" })
  @IsIn(DECISIONES_DE_TIP_DUDOSO)
  decision!: DecisionDeTipDudoso;

  @ApiPropertyOptional({ description: "Con FUSIONAR: el TIP que se queda" })
  @IsOptional()
  @IsString()
  tipCorrecto?: string;
}

/** Cuerpo de la confirmación. Un caso dudoso sin decisión no se fusiona ni se recuerda. */
export class ConfirmarImportacionDto {
  @ApiPropertyOptional({ type: [DecisionTipDudosoDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DecisionTipDudosoDto)
  decisiones?: DecisionTipDudosoDto[];
}
