import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, Matches } from "class-validator";

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export class BajaDto {
  @ApiProperty()
  id!: number;

  @ApiProperty({ example: "Z58871S", description: "TIP normalizado del Agente" })
  tip!: string;

  @ApiProperty({ example: "2026-10-01", description: "Primer día de la Baja" })
  desde!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: "2026-12-15",
    description: "Último día de la Baja, o `null` si no tiene fecha de fin",
  })
  hasta!: string | null;
}

/** Fechas de una Baja nueva o modificada. */
export class PeriodoDeBajaDto {
  @ApiProperty({ example: "2026-10-01", description: "AAAA-MM-DD" })
  @IsString()
  @Matches(FECHA, { message: "desde tiene que ser una fecha AAAA-MM-DD" })
  desde!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: "2026-12-15",
    description: "AAAA-MM-DD, no anterior a desde. Sin ella (o `null`), la Baja no tiene fin",
  })
  @IsOptional()
  @IsString()
  @Matches(FECHA, { message: "hasta tiene que ser una fecha AAAA-MM-DD" })
  hasta?: string | null;
}
