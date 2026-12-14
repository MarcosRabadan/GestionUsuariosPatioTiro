import { ApiProperty } from "@nestjs/swagger";

/** Equivalencia de TIP guardada, con el nombre del Agente al que lleva. */
export class EquivalenciaTipDto {
  @ApiProperty({ example: "F889742X" })
  tipErroneo!: string;

  @ApiProperty({ example: "F88742X" })
  tipCorrecto!: string;

  @ApiProperty({ type: String, nullable: true, description: "Del Agente del TIP correcto" })
  apellidos!: string | null;

  @ApiProperty({ type: String, nullable: true })
  nombre!: string | null;

  @ApiProperty({ format: "date-time" })
  creada!: string;
}

/** TIP dudoso que la persona resolvió sin fusionar y que ya no se vuelve a preguntar. */
export class TipDudosoRevisadoDto {
  @ApiProperty()
  id!: number;

  @ApiProperty({ enum: ["MISMO_NOMBRE", "MISMO_TIP"], enumName: "TipoDeTipDudoso" })
  tipo!: string;

  @ApiProperty({ enum: ["DISTINTOS", "MISMO_AGENTE"], enumName: "DecisionRevisada" })
  decision!: string;

  @ApiProperty()
  tipA!: string;

  @ApiProperty()
  nombreA!: string;

  @ApiProperty()
  tipB!: string;

  @ApiProperty()
  nombreB!: string;

  @ApiProperty({ format: "date-time" })
  creado!: string;
}
