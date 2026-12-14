import { Body, Controller, Get, Post } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from "@nestjs/swagger";
import { Public } from "../access/access.decorator";
import { FichaAgenteDto } from "../agentes/dto/ficha-agente.dto";
import { AgentesManualesService } from "./agentes-manuales.service";
import { AltaAgenteManualDto, OpcionesDeAltaDto } from "./dto/alta-agente-manual.dto";
import { ConflictoDeAltaDto, ErrorDeAltaDto } from "./dto/errores-de-alta.dto";

/** Alta de Agentes manuales: sin Excel, desde la pestaña «Nuevo Agente». */
@ApiTags("agentes-manuales")
@Controller("agentes-manuales")
export class AgentesManualesController {
  constructor(private readonly agentesManuales: AgentesManualesService) {}

  /** Los Empleos que ya tienen los Agentes, sin repetir y en orden: los sugiere el formulario. */
  @Get("empleos")
  @Public()
  @ApiOkResponse({ type: [String] })
  empleos(): Promise<string[]> {
    return this.agentesManuales.empleos();
  }

  /** Actividades y Unidades que se pueden elegir en el alta, aunque no se haya importado nada. */
  @Get("opciones")
  @Public()
  @ApiOkResponse({ type: OpcionesDeAltaDto })
  opciones(): Promise<OpcionesDeAltaDto> {
    return this.agentesManuales.opciones();
  }

  /** Crea el Agente y sus Sesiones manuales en una sola operación; devuelve su ficha. */
  @Post()
  @Public()
  @ApiCreatedResponse({ type: FichaAgenteDto })
  @ApiBadRequestResponse({
    type: ErrorDeAltaDto,
    description:
      "Datos no válidos: TIP sin formato, Unidad inexistente, sin Prácticas o repetidas, fecha inexistente, futura, de julio/agosto o fuera de la Actividad, Actividad futura",
  })
  @ApiConflictResponse({ type: ConflictoDeAltaDto, description: "El registro ya existe" })
  crear(@Body() datos: AltaAgenteManualDto): Promise<FichaAgenteDto> {
    return this.agentesManuales.crear(datos);
  }
}
