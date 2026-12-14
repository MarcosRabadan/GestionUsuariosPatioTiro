import { ApiProperty } from "@nestjs/swagger";

/** Lo que se ha borrado al eliminar una Actividad. */
export class ActividadEliminadaDto {
  @ApiProperty({ description: "Sesiones borradas, del Excel y manuales", example: 412 })
  sesiones!: number;

  @ApiProperty({ description: "Convocatorias borradas, del Cuadrante y del Anexo", example: 80 })
  convocatorias!: number;

  @ApiProperty({ description: "Agentes borrados porque se han quedado sin Sesiones", example: 12 })
  agentes!: number;
}
