import { ApiProperty } from "@nestjs/swagger";
import { IsIn, Matches } from "class-validator";
import { UNIDADES } from "../../libro/interpretacion/unidades";

export const PRACTICAS = ["TIRO", "PATIO", "EXTENSIBLE"] as const;
export type PracticaDeSesion = (typeof PRACTICAS)[number];

const CODIGOS_DE_UNIDAD = UNIDADES.map((u) => u.codigo);

/** Práctica, fecha y Unidad de una Sesión manual, al añadirla o al modificar una Sesión. */
export class SesionManualDto {
  @ApiProperty({ enum: PRACTICAS, enumName: "Practica", example: "PATIO" })
  @IsIn(PRACTICAS, { message: "La Práctica tiene que ser TIRO, PATIO o EXTENSIBLE" })
  practica!: PracticaDeSesion;

  @ApiProperty({ example: "2026-11-30", description: "AAAA-MM-DD, dentro de una Actividad" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "La fecha tiene que ir como AAAA-MM-DD" })
  fecha!: string;

  @ApiProperty({ example: "NUS", description: "Código de la Unidad" })
  @IsIn(CODIGOS_DE_UNIDAD, { message: "La Unidad no existe" })
  unidad!: string;
}
