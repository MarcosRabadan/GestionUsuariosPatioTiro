import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { CAMPOS_EDITABLES, type CampoEditable } from "../datos-editados";

/** Recorta y pasa a mayúsculas, como vienen en el Excel. */
const enMayusculas = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim().toLocaleUpperCase("es") : value;

/** Recorta los espacios de los extremos. */
const recortado = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;

/** «Editar datos»: corrección a mano de apellidos, nombre o Empleo. Lo que no se manda no cambia. */
export class EditarDatosAgenteDto {
  @ApiPropertyOptional({
    example: "GARCÍA PEÑA",
    description: "Se guarda recortado y en mayúsculas",
  })
  @IsOptional()
  @Transform(enMayusculas)
  @IsString()
  @IsNotEmpty({ message: "Los apellidos no pueden quedar vacíos" })
  @MaxLength(200)
  apellidos?: string;

  @ApiPropertyOptional({ example: "ANA", description: "Se guarda recortado y en mayúsculas" })
  @IsOptional()
  @Transform(enMayusculas)
  @IsString()
  @IsNotEmpty({ message: "El nombre no puede quedar vacío" })
  @MaxLength(200)
  nombre?: string;

  @ApiPropertyOptional({ example: "CABO 1º", description: "Se guarda recortado" })
  @IsOptional()
  @Transform(recortado)
  @IsString()
  @MaxLength(200)
  empleo?: string;
}

/** Un dato del Agente corregido a mano: manda sobre el Excel hasta que se vuelve a su valor. */
export class DatoEditadoDto {
  @ApiProperty({ enum: CAMPOS_EDITABLES, enumName: "CampoEditableDeAgente" })
  campo!: CampoEditable;

  @ApiProperty({ example: "GARCIA PENA", description: "Valor que trae el Excel" })
  excel!: string;
}
