import { Controller, Delete, Get, HttpCode, Param, ParseIntPipe } from "@nestjs/common";
import {
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { Public } from "../access/access.decorator";
import { EquivalenciaTipDto, TipDudosoRevisadoDto } from "./dto/equivalencia.dto";
import { EquivalenciasService } from "./equivalencias.service";

@ApiTags("equivalencias")
@Controller("equivalencias")
export class EquivalenciasController {
  constructor(private readonly equivalencias: EquivalenciasService) {}

  /** Equivalencias de TIP guardadas: TIP erróneo → TIP correcto. */
  @Get()
  @Public()
  @ApiOkResponse({ type: [EquivalenciaTipDto] })
  listar(): Promise<EquivalenciaTipDto[]> {
    return this.equivalencias.listar();
  }

  /** TIP dudosos resueltos sin fusionar, que no se vuelven a preguntar. */
  @Get("revisados")
  @Public()
  @ApiOkResponse({ type: [TipDudosoRevisadoDto] })
  listarRevisados(): Promise<TipDudosoRevisadoDto[]> {
    return this.equivalencias.listarRevisados();
  }

  /** Olvida un TIP dudoso revisado: la siguiente importación lo vuelve a preguntar. */
  @Delete("revisados/:id")
  @Public()
  @HttpCode(204)
  @ApiNoContentResponse({ description: "Borrado" })
  @ApiNotFoundResponse({ description: "No existe" })
  borrarRevisado(@Param("id", ParseIntPipe) id: number): Promise<void> {
    return this.equivalencias.borrarRevisado(id);
  }

  /** Borra una Equivalencia: la siguiente importación vuelve a tratar los dos TIP por separado. */
  @Delete(":tipErroneo")
  @Public()
  @HttpCode(204)
  @ApiParam({ name: "tipErroneo", example: "F889742X" })
  @ApiNoContentResponse({ description: "Borrada" })
  @ApiNotFoundResponse({ description: "No existe" })
  borrar(@Param("tipErroneo") tipErroneo: string): Promise<void> {
    return this.equivalencias.borrar(tipErroneo);
  }
}
