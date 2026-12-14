import { ApiProperty } from "@nestjs/swagger";

/** Agente que la persona ha borrado: las importaciones ignoran sus filas hasta que se recupera. */
export class AgenteBorradoDto {
  @ApiProperty({ example: "Z58871S" })
  tip!: string;

  @ApiProperty()
  apellidos!: string;

  @ApiProperty()
  nombre!: string;

  @ApiProperty()
  empleo!: string;

  @ApiProperty({ description: "Sesiones que tenía al borrarlo" })
  sesiones!: number;

  @ApiProperty({ format: "date-time", description: "Cuándo se borró" })
  borrado!: string;
}
