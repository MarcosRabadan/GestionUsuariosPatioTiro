import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  ValidateNested,
} from "class-validator";
import { ActividadDto, UnidadDto } from "../../actividades/dto/actividad.dto";
import { UNIDADES } from "../../libro/interpretacion/unidades";
import { PRACTICAS, type PracticaDeSesion } from "../../sesiones/dto/sesion-manual.dto";

const CODIGOS_DE_UNIDAD = UNIDADES.map((u) => u.codigo);

/** Recortado y en mayúsculas, como vienen del Excel. */
const enMayusculas = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim().toUpperCase() : value;

/** Actividad del calendario a la que se da de alta el Agente: la en curso o una anterior. */
export class ActividadElegidaDto {
  @ApiProperty({ example: 2026 })
  @IsInt({ message: "El año de la Actividad no es válido" })
  anio!: number;

  @ApiProperty({ enum: [1, 2], example: 2 })
  @IsIn([1, 2], { message: "La Actividad tiene que ser la 1ª o la 2ª" })
  numero!: 1 | 2;
}

/** Una Práctica que ha hecho, con su fecha: será una Sesión manual. */
export class SesionDeAltaDto {
  @ApiProperty({ enum: PRACTICAS, enumName: "Practica", example: "TIRO" })
  @IsIn(PRACTICAS, { message: "La Práctica tiene que ser TIRO, PATIO o EXTENSIBLE" })
  practica!: PracticaDeSesion;

  @ApiProperty({ example: "2026-10-01", description: "AAAA-MM-DD, dentro de la Actividad elegida" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "La fecha tiene que ir como AAAA-MM-DD" })
  fecha!: string;
}

/** Alta de un Agente manual: sus datos y al menos una Sesión manual en la Actividad elegida. */
export class AltaAgenteManualDto {
  @ApiProperty({ type: ActividadElegidaDto })
  @ValidateNested()
  @Type(() => ActividadElegidaDto)
  actividad!: ActividadElegidaDto;

  @ApiProperty({
    example: "Z-58871-S",
    description:
      "Se admite con guiones o espacios; se guarda normalizado (letra + 5 dígitos + letra)",
  })
  @IsString({ message: "El TIP es obligatorio" })
  tip!: string;

  @ApiProperty({ example: "GARCÍA PEÑA", description: "Se guarda recortado y en mayúsculas" })
  @Transform(enMayusculas)
  @IsString({ message: "Los apellidos son obligatorios" })
  @IsNotEmpty({ message: "Los apellidos son obligatorios" })
  apellidos!: string;

  @ApiProperty({ example: "ANA", description: "Se guarda recortado y en mayúsculas" })
  @Transform(enMayusculas)
  @IsString({ message: "El nombre es obligatorio" })
  @IsNotEmpty({ message: "El nombre es obligatorio" })
  nombre!: string;

  @ApiPropertyOptional({ example: "GC", description: "Texto libre; vacío si no se indica" })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value))
  @IsString({ message: "El Empleo tiene que ser un texto" })
  empleo?: string;

  @ApiProperty({ example: "NUS", description: "Código de la Unidad" })
  @IsIn(CODIGOS_DE_UNIDAD, { message: "La Unidad no existe" })
  unidad!: string;

  @ApiProperty({
    type: [SesionDeAltaDto],
    description: "De 1 a 3 Prácticas, sin repetir ninguna, cada una con su fecha",
  })
  @IsArray({ message: "Hay que marcar al menos una Práctica" })
  @ArrayMinSize(1, { message: "Hay que marcar al menos una Práctica" })
  @ArrayMaxSize(3, { message: "Como mucho una Sesión de cada Práctica" })
  @ValidateNested({ each: true })
  @Type(() => SesionDeAltaDto)
  sesiones!: SesionDeAltaDto[];

  @ApiPropertyOptional({
    description: "Confirma que es otra persona aunque haya un Agente con el mismo nombre",
  })
  @IsOptional()
  @IsBoolean()
  esOtraPersona?: boolean;
}

/** Una Actividad que se puede elegir en el alta. */
export class ActividadElegibleDto extends ActividadDto {
  @ApiProperty({
    description: "Si es la Actividad en curso hoy (en julio y agosto no hay ninguna)",
  })
  enCurso!: boolean;
}

/** Lo que ofrece el formulario de alta: Actividades elegibles y Unidades. */
export class OpcionesDeAltaDto {
  @ApiProperty({
    type: [ActividadElegibleDto],
    description:
      "La en curso y las anteriores, de la más reciente a la más antigua; nunca una futura",
  })
  actividades!: ActividadElegibleDto[];

  @ApiProperty({
    type: [UnidadDto],
    description: "Todas las Unidades, aunque no se haya importado ningún Excel",
  })
  unidades!: UnidadDto[];
}
