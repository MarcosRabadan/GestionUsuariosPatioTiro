import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { Public } from "../access/access.decorator";
import { BajasService } from "./bajas.service";
import { BajaDto, PeriodoDeBajaDto } from "./dto/baja.dto";

@ApiTags("bajas")
@Controller()
export class BajasController {
  constructor(private readonly bajas: BajasService) {}

  /** Bajas del Agente, de la más reciente a la más antigua. */
  @Get("agentes/:tip/bajas")
  @Public()
  @ApiParam({ name: "tip", example: "Z58871S", description: "Se normaliza antes de buscar" })
  @ApiOkResponse({ type: [BajaDto] })
  @ApiNotFoundResponse({ description: "No hay ningún Agente con ese TIP" })
  listar(@Param("tip") tip: string): Promise<BajaDto[]> {
    return this.bajas.listar(tip);
  }

  /** Pone una Baja al Agente, con fecha desde y fecha hasta opcional. */
  @Post("agentes/:tip/bajas")
  @Public()
  @ApiParam({ name: "tip", example: "Z58871S", description: "Se normaliza antes de buscar" })
  @ApiCreatedResponse({ type: BajaDto })
  @ApiBadRequestResponse({ description: "Una fecha no es válida o hasta es anterior a desde" })
  @ApiNotFoundResponse({ description: "No hay ningún Agente con ese TIP" })
  crear(@Param("tip") tip: string, @Body() periodo: PeriodoDeBajaDto): Promise<BajaDto> {
    return this.bajas.crear(tip, periodo);
  }

  /** Cambia las fechas de una Baja. Sin `hasta` (o con `null`), la Baja queda sin fin. */
  @Put("bajas/:id")
  @Public()
  @ApiOkResponse({ type: BajaDto })
  @ApiBadRequestResponse({ description: "Una fecha no es válida o hasta es anterior a desde" })
  @ApiNotFoundResponse({ description: "La Baja no existe" })
  modificar(
    @Param("id", ParseIntPipe) id: number,
    @Body() periodo: PeriodoDeBajaDto,
  ): Promise<BajaDto> {
    return this.bajas.modificar(id, periodo);
  }

  /** Quita la Baja. */
  @Delete("bajas/:id")
  @Public()
  @HttpCode(204)
  @ApiNoContentResponse({ description: "Quitada" })
  @ApiNotFoundResponse({ description: "La Baja no existe" })
  borrar(@Param("id", ParseIntPipe) id: number): Promise<void> {
    return this.bajas.borrar(id);
  }
}
