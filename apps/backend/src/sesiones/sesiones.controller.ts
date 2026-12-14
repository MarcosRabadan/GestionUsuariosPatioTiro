import { Body, Controller, Delete, HttpCode, Param, ParseIntPipe, Post, Put } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { Public } from "../access/access.decorator";
import { SesionDeFichaDto } from "../agentes/dto/ficha-agente.dto";
import { SesionManualDto } from "./dto/sesion-manual.dto";
import { SesionesService } from "./sesiones.service";

/** Correcciones a mano de las Sesiones de un Agente, desde su ficha. */
@ApiTags("sesiones")
@ApiParam({ name: "tip", example: "Z58871S", description: "Se normaliza antes de buscar" })
@Controller("agentes/:tip")
export class SesionesController {
  constructor(private readonly sesiones: SesionesService) {}

  /** Añade una Sesión manual: ninguna importación la toca. */
  @Post("sesiones")
  @Public()
  @ApiCreatedResponse({ type: SesionDeFichaDto })
  @ApiBadRequestResponse({ description: "La fecha no cae en ninguna Actividad o no es válida" })
  @ApiNotFoundResponse({ description: "No hay ningún Agente con ese TIP" })
  @ApiConflictResponse({ description: "El Agente ya tiene esa Sesión (misma fecha y Práctica)" })
  anadir(@Param("tip") tip: string, @Body() datos: SesionManualDto): Promise<SesionDeFichaDto> {
    return this.sesiones.anadir(tip, datos);
  }

  /**
   * Cambia la Práctica, la fecha o la Unidad. Si la Sesión viene del Excel, se elimina la
   * original y se añade la corregida como Sesión manual; si ya es manual, se cambia sin más.
   */
  @Put("sesiones/:id")
  @Public()
  @ApiOkResponse({ type: SesionDeFichaDto })
  @ApiBadRequestResponse({ description: "La fecha no cae en ninguna Actividad o no es válida" })
  @ApiNotFoundResponse({ description: "El Agente no existe o no tiene esa Sesión" })
  @ApiConflictResponse({ description: "El Agente ya tiene esa Sesión (misma fecha y Práctica)" })
  modificar(
    @Param("tip") tip: string,
    @Param("id", ParseIntPipe) id: number,
    @Body() datos: SesionManualDto,
  ): Promise<SesionDeFichaDto> {
    return this.sesiones.modificar(tip, id, datos);
  }

  /** La convierte en Sesión eliminada: las importaciones siguientes no la vuelven a meter. */
  @Delete("sesiones/:id")
  @Public()
  @HttpCode(204)
  @ApiNoContentResponse({ description: "Eliminada" })
  @ApiNotFoundResponse({ description: "El Agente no existe o no tiene esa Sesión" })
  eliminar(@Param("tip") tip: string, @Param("id", ParseIntPipe) id: number): Promise<void> {
    return this.sesiones.eliminar(tip, id);
  }

  /** Recupera una Sesión eliminada: vuelve a estar, y las importaciones vuelven a meterla. */
  @Post("sesiones-eliminadas/:id/recuperar")
  @Public()
  @HttpCode(204)
  @ApiNoContentResponse({ description: "Recuperada" })
  @ApiNotFoundResponse({ description: "El Agente no existe o no tiene esa Sesión eliminada" })
  recuperar(@Param("tip") tip: string, @Param("id", ParseIntPipe) id: number): Promise<void> {
    return this.sesiones.recuperar(tip, id);
  }
}
