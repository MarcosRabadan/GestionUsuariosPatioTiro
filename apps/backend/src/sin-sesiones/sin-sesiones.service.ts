import { Injectable } from "@nestjs/common";
import type { Actividad } from "../actividades/calendario";
import { ActividadDto, type UnidadDto } from "../actividades/dto/actividad.dto";
import type { UnidadDeAgente } from "../actividades/estado-actividad";
import { bajasPorTip } from "../bajas/baja";
import { PrismaService } from "../prisma/prisma.service";
import { paginar } from "../shared/paginacion";
import type {
  AgenteSinSesionesDto,
  FiltrosSinSesionesDto,
  SinSesionesDto,
} from "./dto/sin-sesiones.dto";
import { agentesSinSesiones, type AgenteSinSesiones } from "./sin-sesiones";

@Injectable()
export class SinSesionesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Agentes Sin Sesiones en la Actividad, y aparte los que están de baja en ella. */
  async listar(
    consultada: Actividad,
    filtros: FiltrosSinSesionesDto = {},
  ): Promise<SinSesionesDto> {
    const enConsultada = { actividadAnio: consultada.anio, actividadNumero: consultada.numero };
    const [agentes, bajas] = await Promise.all([
      this.prisma.agente.findMany({
        where: { sesiones: { none: enConsultada } },
        include: { sesiones: { include: { unidad: true } } },
      }),
      this.prisma.baja.findMany(),
    ]);

    const bajasDe = bajasPorTip(bajas);
    const sinSesiones = agentesSinSesiones(
      consultada,
      agentes.map((a) => ({
        ...a,
        bajas: bajasDe.get(a.tip) ?? [],
        sesiones: a.sesiones.map((s) => ({
          fecha: s.fecha,
          practica: s.practica,
          unidad: s.unidad,
          actividad: { anio: s.actividadAnio, numero: s.actividadNumero === 1 ? 1 : 2 },
        })),
      })),
    );

    const filtrados = sinSesiones.filter(
      (a) => !filtros.unidad || a.unidad.codigo === filtros.unidad,
    );
    const { items, ...datosDePagina } = paginar(
      filtrados.filter((a) => !a.deBaja),
      filtros,
    );
    return {
      ...datosDePagina,
      actividad: ActividadDto.from(consultada),
      unidades: unidades(sinSesiones),
      agentes: items.map(dto),
      deBaja: filtrados.filter((a) => a.deBaja).map(dto),
    };
  }
}

function unidadDto(unidad: UnidadDeAgente): UnidadDto {
  return { codigo: unidad.codigo, nombre: unidad.nombre, burocratica: unidad.burocratica };
}

function unidades(agentes: AgenteSinSesiones[]): UnidadDto[] {
  const porCodigo = new Map(agentes.map((a) => [a.unidad.codigo, a.unidad]));
  return [...porCodigo.values()].sort((a, b) => a.codigo.localeCompare(b.codigo)).map(unidadDto);
}

function dto({ deBaja: _deBaja, ...agente }: AgenteSinSesiones): AgenteSinSesionesDto {
  return {
    ...agente,
    unidad: unidadDto(agente.unidad),
    ultimaActividad: ActividadDto.from(agente.ultimaActividad),
  };
}
