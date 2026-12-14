import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from "@nestjs/swagger";
import { Public } from "../access/access.decorator";
import {
  ConfirmarImportacionDto,
  ImportacionDto,
  ImportacionPendienteDto,
  SubirImportacionDto,
  UltimaImportacionDto,
} from "./dto/importacion.dto";
import { ImportacionesService } from "./importaciones.service";

const TAMANO_MAXIMO = 20 * 1024 * 1024;

@ApiTags("importaciones")
@Controller("importaciones")
export class ImportacionesController {
  constructor(private readonly importaciones: ImportacionesService) {}

  /** Sube el Excel del mes y lo interpreta, sin guardar nada todavía. */
  @Post()
  @Public()
  @UseInterceptors(FileInterceptor("fichero", { limits: { fileSize: TAMANO_MAXIMO } }))
  @ApiConsumes("multipart/form-data")
  @ApiBody({ type: SubirImportacionDto })
  @ApiCreatedResponse({ type: ImportacionPendienteDto })
  @ApiBadRequestResponse({ description: "Falta el fichero o no se puede leer" })
  subir(
    @UploadedFile() fichero: Express.Multer.File | undefined,
  ): Promise<ImportacionPendienteDto> {
    if (!fichero) throw new BadRequestException("Falta el fichero");
    // Multer da el nombre en latin1: se recupera el UTF-8 original (tildes, eñes).
    const nombreFichero = Buffer.from(fichero.originalname, "latin1").toString("utf8");
    return this.importaciones.subir(nombreFichero, fichero.buffer);
  }

  /**
   * Guarda la importación pendiente: sustituye todas las Sesiones. Con las decisiones sobre los
   * TIP dudosos: cada fusión aceptada crea una Equivalencia de TIP.
   */
  @Post(":id/confirmar")
  @Public()
  @ApiBody({ type: ConfirmarImportacionDto, required: false })
  @ApiCreatedResponse({ type: ImportacionDto })
  @ApiBadRequestResponse({ description: "Alguna decisión no encaja con los TIP dudosos" })
  @ApiNotFoundResponse({ description: "No es la importación pendiente" })
  confirmar(
    @Param("id") id: string,
    @Body() cuerpo: ConfirmarImportacionDto,
  ): Promise<ImportacionDto> {
    return this.importaciones.confirmar(id, cuerpo?.decisiones ?? []);
  }

  /** Descarta la importación pendiente: no se guarda nada. */
  @Delete(":id")
  @Public()
  @HttpCode(204)
  @ApiNoContentResponse({ description: "Descartada" })
  @ApiNotFoundResponse({ description: "No es la importación pendiente" })
  cancelar(@Param("id") id: string): void {
    this.importaciones.cancelar(id);
  }

  /** Fecha y nombre del fichero de la última importación confirmada. */
  @Get("ultima")
  @Public()
  @ApiOkResponse({ type: UltimaImportacionDto })
  ultima(): Promise<UltimaImportacionDto> {
    return this.importaciones.ultima();
  }
}
