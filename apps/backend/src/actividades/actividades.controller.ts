import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Query,
  StreamableFile,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiParam,
  ApiProduces,
  ApiTags,
} from "@nestjs/swagger";
import { Public } from "../access/access.decorator";
import { ActividadesService } from "./actividades.service";
import type { Actividad } from "./calendario";
import { ActividadDto, EstadoActividadDto } from "./dto/actividad.dto";
import { ActividadEliminadaDto } from "./dto/actividad-eliminada.dto";
import { AnioDeActividadesDto } from "./dto/anio-de-actividades.dto";
import { FiltroUnidadDto } from "./dto/filtro-unidad.dto";
import { FiltrosEstadoActividadDto, FiltrosEstadoDto } from "./dto/filtros-estado.dto";
import { nombreDeFichero, XLSX_MIME } from "./pendientes-excel";

@ApiTags("actividades")
@Controller("actividades")
export class ActividadesController {
  constructor(private readonly actividades: ActividadesService) {}

  /** Actividades con datos, de la más reciente a la más antigua. */
  @Get()
  @Public()
  @ApiOkResponse({ type: [ActividadDto] })
  listar(): Promise<ActividadDto[]> {
    return this.actividades.listar();
  }

  /**
   * Cada Agente con alguna Sesión en la Actividad: la fecha de su tiro y de su patio, y si
   * cumple o qué Prácticas obligatorias le faltan. Los filtros se combinan entre ellos.
   */
  @Get(":anio/:numero/estado")
  @Public()
  @ApiParam({ name: "anio", type: Number, example: 2026 })
  @ApiParam({ name: "numero", type: Number, enum: [1, 2], example: 2 })
  @ApiOkResponse({ type: EstadoActividadDto })
  @ApiBadRequestResponse({ description: "La Actividad no existe o un filtro no es válido" })
  estado(
    @Param("anio", ParseIntPipe) anio: number,
    @Param("numero", ParseIntPipe) numero: number,
    @Query() filtros: FiltrosEstadoActividadDto,
  ): Promise<EstadoActividadDto> {
    return this.actividades.estado(actividadConsultada(anio, numero), filtros);
  }

  /**
   * Elimina la Actividad para volver a importarla (por ejemplo, si el Excel estaba incompleto):
   * borra sus Sesiones, también las manuales, sus Convocatorias, sus Sesiones eliminadas y los
   * Agentes que se quedan sin Sesiones. No se puede deshacer.
   */
  @Delete(":anio/:numero")
  @Public()
  @ApiParam({ name: "anio", type: Number, example: 2026 })
  @ApiParam({ name: "numero", type: Number, enum: [1, 2], example: 2 })
  @ApiOkResponse({ type: ActividadEliminadaDto })
  @ApiBadRequestResponse({ description: "La Actividad no existe" })
  eliminar(
    @Param("anio", ParseIntPipe) anio: number,
    @Param("numero", ParseIntPipe) numero: number,
  ): Promise<ActividadEliminadaDto> {
    return this.actividades.eliminar(actividadConsultada(anio, numero));
  }

  /**
   * Año de Actividades («Total AAAA»): la 1ª y la 2ª Actividad del año juntas, de febrero a enero
   * del año siguiente. Cada Agente con Sesiones en alguna de las dos y cómo quedó en cada una;
   * arriba, por Unidad, cuántos cumplen la 1ª, la 2ª y las dos. Mismos filtros que una Actividad.
   */
  @Get(":anio/total")
  @Public()
  @ApiParam({ name: "anio", type: Number, example: 2026 })
  @ApiOkResponse({ type: AnioDeActividadesDto })
  @ApiBadRequestResponse({ description: "Un filtro no es válido" })
  anio(
    @Param("anio", ParseIntPipe) anio: number,
    @Query() filtros: FiltrosEstadoDto,
  ): Promise<AnioDeActividadesDto> {
    return this.actividades.anio(anio, filtros);
  }

  /**
   * Excel con los Pendientes de la Actividad, para enviarlo a cada Unidad: Unidad, Empleo,
   * apellidos, nombre, TIP, Prácticas que le faltan y convocatoria. Los que cumplen no salen.
   */
  @Get(":anio/:numero/pendientes.xlsx")
  @Public()
  @ApiParam({ name: "anio", type: Number, example: 2026 })
  @ApiParam({ name: "numero", type: Number, enum: [1, 2], example: 2 })
  @ApiProduces(XLSX_MIME)
  @ApiOkResponse({
    description: "Libro .xlsx con una hoja «Pendientes»",
    schema: { type: "string", format: "binary" },
  })
  @ApiBadRequestResponse({ description: "La Actividad no existe o el filtro no es válido" })
  async pendientesXlsx(
    @Param("anio", ParseIntPipe) anio: number,
    @Param("numero", ParseIntPipe) numero: number,
    @Query() { unidad }: FiltroUnidadDto,
  ): Promise<StreamableFile> {
    const consultada = actividadConsultada(anio, numero);
    const libro = await this.actividades.pendientesXlsx(consultada, unidad);
    return new StreamableFile(libro, {
      type: XLSX_MIME,
      disposition: `attachment; filename="${nombreDeFichero(consultada, unidad)}"`,
    });
  }
}

function actividadConsultada(anio: number, numero: number): Actividad {
  if (numero !== 1 && numero !== 2) {
    throw new BadRequestException("La Actividad es la 1ª o la 2ª");
  }
  return { anio, numero };
}
