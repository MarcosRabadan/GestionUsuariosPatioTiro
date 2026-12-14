import { Body, Controller, Delete, Get, Param, ParseEnumPipe, Patch } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { Public } from "../access/access.decorator";
import { AgentesService } from "./agentes.service";
import { CAMPOS_EDITABLES, type CampoEditable } from "./datos-editados";
import { EditarDatosAgenteDto } from "./dto/editar-datos.dto";
import { FichaAgenteDto } from "./dto/ficha-agente.dto";

@ApiTags("agentes")
@Controller("agentes")
export class AgentesController {
  constructor(private readonly agentes: AgentesService) {}

  /** Ficha del Agente: sus datos, su Unidad actual y todas sus Sesiones por Actividad. */
  @Get(":tip")
  @Public()
  @ApiParam({ name: "tip", example: "Z58871S", description: "Se normaliza antes de buscar" })
  @ApiOkResponse({ type: FichaAgenteDto })
  @ApiNotFoundResponse({ description: "No hay ningún Agente con ese TIP" })
  ficha(@Param("tip") tip: string): Promise<FichaAgenteDto> {
    return this.agentes.ficha(tip);
  }

  /**
   * «Editar datos»: corrige a mano apellidos, nombre o Empleo. Un campo corregido manda sobre
   * el Excel: las importaciones no lo cambian. El TIP no se edita.
   */
  @Patch(":tip")
  @Public()
  @ApiParam({ name: "tip", example: "Z58871S", description: "Se normaliza antes de buscar" })
  @ApiOkResponse({ type: FichaAgenteDto })
  @ApiBadRequestResponse({ description: "Apellidos o nombre vacíos" })
  @ApiNotFoundResponse({ description: "No hay ningún Agente con ese TIP" })
  editarDatos(
    @Param("tip") tip: string,
    @Body() correccion: EditarDatosAgenteDto,
  ): Promise<FichaAgenteDto> {
    return this.agentes.editarDatos(tip, correccion);
  }

  /** Deshace la corrección de un dato: vuelve a valer el del Excel. */
  @Delete(":tip/correcciones/:campo")
  @Public()
  @ApiParam({ name: "tip", example: "Z58871S", description: "Se normaliza antes de buscar" })
  @ApiParam({ name: "campo", enum: CAMPOS_EDITABLES, enumName: "CampoEditableDeAgente" })
  @ApiOkResponse({ type: FichaAgenteDto })
  @ApiBadRequestResponse({ description: "Campo no válido" })
  @ApiNotFoundResponse({ description: "No hay ningún Agente con ese TIP" })
  volverAlExcel(
    @Param("tip") tip: string,
    @Param("campo", new ParseEnumPipe(Object.fromEntries(CAMPOS_EDITABLES.map((c) => [c, c]))))
    campo: CampoEditable,
  ): Promise<FichaAgenteDto> {
    return this.agentes.volverAlExcel(tip, campo);
  }
}
