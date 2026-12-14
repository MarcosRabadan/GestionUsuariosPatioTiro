import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export const CAMPOS_DE_ALTA = [
  "actividad",
  "tip",
  "sesiones",
  "TIRO",
  "PATIO",
  "EXTENSIBLE",
] as const;
export type CampoDeAlta = (typeof CAMPOS_DE_ALTA)[number];

/** 400 del alta: qué falla y, si se sabe, en qué campo (TIRO, PATIO o EXTENSIBLE: su fecha). */
export class ErrorDeAltaDto {
  @ApiProperty({ example: 400 })
  statusCode!: number;

  @ApiProperty({
    oneOf: [{ type: "string" }, { type: "array", items: { type: "string" } }],
    example: "La fecha 10/08/2026 no está en ninguna Actividad: en julio y agosto no hay Actividad",
  })
  message!: string | string[];

  @ApiPropertyOptional({
    enum: CAMPOS_DE_ALTA,
    enumName: "CampoDeAlta",
    description: "Campo al que se refiere el error; TIRO, PATIO o EXTENSIBLE es su fecha",
  })
  campo?: CampoDeAlta;
}

/** MISMO_NOMBRE: otro Agente se llama igual con otro TIP; se confirma con `esOtraPersona`. */
export const MOTIVOS_DE_CONFLICTO = [
  "AGENTE_EXISTE",
  "AGENTE_BORRADO",
  "TIP_ERRONEO",
  "MISMO_NOMBRE",
] as const;
export type MotivoDeConflicto = (typeof MOTIVOS_DE_CONFLICTO)[number];

export class AgenteQueYaExisteDto {
  @ApiProperty({ example: "Z58871S" })
  tip!: string;

  @ApiProperty({ example: "GARCÍA PEÑA" })
  apellidos!: string;

  @ApiProperty({ example: "ANA" })
  nombre!: string;
}

/** 409 del alta: el registro ya existe. El motivo dice qué enseñar (enlace, confirmación…). */
export class ConflictoDeAltaDto {
  @ApiProperty({ example: 409 })
  statusCode!: number;

  @ApiProperty({
    enum: MOTIVOS_DE_CONFLICTO,
    enumName: "MotivoDeConflicto",
    description:
      "AGENTE_EXISTE: el TIP ya es de un Agente. AGENTE_BORRADO: el TIP es de un Agente borrado (se puede recuperar). TIP_ERRONEO: el TIP es el erróneo de una Equivalencia de TIP (`tipCorrecto` dice cuál es el bueno)",
  })
  motivo!: MotivoDeConflicto;

  @ApiProperty({ example: "Ya existe: GARCÍA PEÑA, ANA" })
  message!: string;

  @ApiProperty({
    type: AgenteQueYaExisteDto,
    description:
      "El Agente que ya tiene ese TIP o que se llama igual; si es un TIP erróneo, el Agente del TIP correcto (sin apellidos ni nombre si no se encuentra)",
  })
  agente!: AgenteQueYaExisteDto;

  @ApiPropertyOptional({
    example: "E70003C",
    description: "Solo con TIP_ERRONEO: el TIP correcto de la Equivalencia",
  })
  tipCorrecto?: string;
}
