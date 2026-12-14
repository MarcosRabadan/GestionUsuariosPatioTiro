import { Controller, Delete, Get, HttpCode, Param, Post } from "@nestjs/common";
import {
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { Public } from "../access/access.decorator";
import { AgentesBorradosService } from "./agentes-borrados.service";
import { AgenteBorradoDto } from "./dto/agente-borrado.dto";

const PARAM_TIP = {
  name: "tip",
  example: "Z58871S",
  description: "Se normaliza antes de buscar",
} as const;

/** Borrar a un Agente que no debería estar, listar los borrados y recuperarlos. */
@ApiTags("agentes-borrados")
@Controller()
export class AgentesBorradosController {
  constructor(private readonly agentesBorrados: AgentesBorradosService) {}

  /**
   * Borra al Agente con sus Sesiones y Convocatorias: desaparece de todas las listas, cifras y
   * exportaciones, y las importaciones siguientes ignoran sus filas hasta que se recupera.
   */
  @Delete("agentes/:tip")
  @Public()
  @HttpCode(204)
  @ApiParam(PARAM_TIP)
  @ApiNoContentResponse({ description: "Borrado" })
  @ApiNotFoundResponse({ description: "No hay ningún Agente con ese TIP" })
  borrar(@Param("tip") tip: string): Promise<void> {
    return this.agentesBorrados.borrar(tip);
  }

  /** Agentes borrados, del más reciente al más antiguo. */
  @Get("agentes-borrados")
  @Public()
  @ApiOkResponse({ type: [AgenteBorradoDto] })
  listar(): Promise<AgenteBorradoDto[]> {
    return this.agentesBorrados.listar();
  }

  /**
   * Recupera al Agente con sus Sesiones y Convocatorias del último Excel importado (sin sus
   * Sesiones eliminadas) y sus Sesiones manuales.
   */
  @Post("agentes-borrados/:tip/recuperar")
  @Public()
  @HttpCode(204)
  @ApiParam(PARAM_TIP)
  @ApiNoContentResponse({ description: "Recuperado" })
  @ApiNotFoundResponse({ description: "No hay ningún Agente borrado con ese TIP" })
  recuperar(@Param("tip") tip: string): Promise<void> {
    return this.agentesBorrados.recuperar(tip);
  }
}
