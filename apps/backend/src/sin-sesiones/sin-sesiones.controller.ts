import { BadRequestException, Controller, Get, Param, ParseIntPipe, Query } from "@nestjs/common";
import { ApiBadRequestResponse, ApiOkResponse, ApiParam, ApiTags } from "@nestjs/swagger";
import { Public } from "../access/access.decorator";
import { FiltrosSinSesionesDto, SinSesionesDto } from "./dto/sin-sesiones.dto";
import { SinSesionesService } from "./sin-sesiones.service";

@ApiTags("sin-sesiones")
@Controller("actividades")
export class SinSesionesController {
  constructor(private readonly sinSesiones: SinSesionesService) {}

  /**
   * Agentes con Sesiones en Actividades anteriores y ninguna en la consultada. Los que tienen una
   * Baja que afecta a la Actividad no son Sin Sesiones: van aparte, en `deBaja`.
   */
  @Get(":anio/:numero/sin-sesiones")
  @Public()
  @ApiParam({ name: "anio", type: Number, example: 2026 })
  @ApiParam({ name: "numero", type: Number, enum: [1, 2], example: 2 })
  @ApiOkResponse({ type: SinSesionesDto })
  @ApiBadRequestResponse({ description: "La Actividad no existe o un filtro no es válido" })
  listar(
    @Param("anio", ParseIntPipe) anio: number,
    @Param("numero", ParseIntPipe) numero: number,
    @Query() filtros: FiltrosSinSesionesDto,
  ): Promise<SinSesionesDto> {
    if (numero !== 1 && numero !== 2) {
      throw new BadRequestException("La Actividad es la 1ª o la 2ª");
    }
    return this.sinSesiones.listar({ anio, numero: numero === 1 ? 1 : 2 }, filtros);
  }
}
