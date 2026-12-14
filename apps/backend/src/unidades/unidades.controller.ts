import { Body, Controller, Delete, Get, Param, ParseEnumPipe, Patch } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { Public } from "../access/access.decorator";
import { CIFRAS, type Cifra } from "./cifras";
import { CorregirUnidadDto, UnidadConCifrasDto } from "./dto/unidad-con-cifras.dto";
import { UnidadesService } from "./unidades.service";

@ApiTags("unidades")
@Controller("unidades")
export class UnidadesController {
  constructor(private readonly unidades: UnidadesService) {}

  /** Unidades por código, con su Catálogo y sus Presentes. */
  @Get()
  @Public()
  @ApiOkResponse({ type: [UnidadConCifrasDto] })
  listar(): Promise<UnidadConCifrasDto[]> {
    return this.unidades.listar();
  }

  /** Corrige a mano el Catálogo o los Presentes. Las importaciones no lo cambian. */
  @Patch(":codigo")
  @Public()
  @ApiParam({ name: "codigo", example: "NUS" })
  @ApiOkResponse({ type: UnidadConCifrasDto })
  @ApiBadRequestResponse({ description: "Cifra no válida" })
  @ApiNotFoundResponse({ description: "No existe" })
  corregir(
    @Param("codigo") codigo: string,
    @Body() correccion: CorregirUnidadDto,
  ): Promise<UnidadConCifrasDto> {
    return this.unidades.corregir(codigo, correccion);
  }

  /** Deshace la corrección de una cifra: vuelve a valer la del Excel. */
  @Delete(":codigo/correcciones/:cifra")
  @Public()
  @ApiParam({ name: "codigo", example: "NUS" })
  @ApiParam({ name: "cifra", enum: CIFRAS, enumName: "CifraDeUnidad" })
  @ApiOkResponse({ type: UnidadConCifrasDto })
  @ApiBadRequestResponse({ description: "Cifra no válida" })
  @ApiNotFoundResponse({ description: "No existe" })
  volverAlExcel(
    @Param("codigo") codigo: string,
    @Param("cifra", new ParseEnumPipe(Object.fromEntries(CIFRAS.map((c) => [c, c]))))
    cifra: Cifra,
  ): Promise<UnidadConCifrasDto> {
    return this.unidades.volverAlExcel(codigo, cifra);
  }
}
