import { Injectable } from "@nestjs/common";
import { bajasPorTip, type PeriodoDeBaja } from "../bajas/baja";
import { PrismaService } from "../prisma/prisma.service";
import { paginar, type Paginacion } from "../shared/paginacion";
import {
  actividadesDelAnio,
  estadoDelAnio,
  pendienteEnElAnio,
  totalesDelAnio,
} from "./anio-de-actividades";
import { compararActividades, periodoDeActividad, type Actividad } from "./calendario";
import type { ActividadEliminadaDto } from "./dto/actividad-eliminada.dto";
import type { AnioDeActividadesDto } from "./dto/anio-de-actividades.dto";
import { ActividadDto, type EstadoActividadDto, type UnidadDto } from "./dto/actividad.dto";
import {
  estadoDeActividad,
  filtrarAgentes,
  filtrarEstado,
  totalesPorUnidad,
  unidadesDeEstado,
  type EstadoDeAgente,
  type FiltrosDeEstado,
  type PracticaHecha,
  type UnidadConCifras,
  type UnidadDeAgente,
} from "./estado-actividad";
import { libroDePendientes } from "./pendientes-excel";
import { cifrasQueValen } from "../unidades/cifras";

@Injectable()
export class ActividadesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Actividades con alguna Sesión, de la más reciente a la más antigua. */
  async listar(): Promise<ActividadDto[]> {
    const grupos = await this.prisma.sesion.groupBy({ by: ["actividadAnio", "actividadNumero"] });
    return grupos
      .map((g) => actividad(g.actividadAnio, g.actividadNumero))
      .sort(compararActividades)
      .map(ActividadDto.from);
  }

  /**
   * Estado de la Actividad. Los filtros y la página se aplican a `agentes` (`total` cuenta todos
   * los que pasan los filtros); `unidades` y `totales` son siempre de la Actividad entera.
   */
  async estado(
    consultada: Actividad,
    {
      pagina,
      porPagina,
      ...filtros
    }: FiltrosDeEstado & { hecha?: PracticaHecha } & Paginacion = {},
  ): Promise<EstadoActividadDto> {
    const { estados, unidades } = await this.calcularEstado(consultada);
    const { items, ...datosDePagina } = paginar(filtrarEstado(estados, filtros), {
      pagina,
      porPagina,
    });
    return {
      ...datosDePagina,
      actividad: ActividadDto.from(consultada),
      unidades: unidadesDeEstado(estados).map(unidadDto),
      totales: totalesPorUnidad(estados, unidades).map((t) => ({
        ...t,
        unidad: unidadDto(t.unidad),
      })),
      agentes: items.map((e) => ({ ...e, unidad: unidadDto(e.unidad) })),
    };
  }

  /**
   * Año de Actividades: cada Agente con Sesiones en la 1ª o en la 2ª Actividad del año y cómo
   * quedó en cada una. Reutiliza el estado de cada Actividad; los filtros y la página, como en
   * `estado` («Solo Pendientes»: Pendiente en alguna de las dos).
   */
  async anio(
    anio: number,
    { pagina, porPagina, ...filtros }: FiltrosDeEstado & Paginacion = {},
  ): Promise<AnioDeActividadesDto> {
    const actividades = actividadesDelAnio(anio);
    const [primera, segunda] = await Promise.all([
      this.calcularEstado(actividades.primera),
      this.calcularEstado(actividades.segunda),
    ]);
    const agentes = estadoDelAnio(
      actividades,
      { primera: primera.estados, segunda: segunda.estados },
      segunda.bajasDe,
    );
    const { items, ...datosDePagina } = paginar(
      filtrarAgentes(agentes, filtros, pendienteEnElAnio),
      { pagina, porPagina },
    );
    return {
      ...datosDePagina,
      anio,
      nombre: `Total ${anio}`,
      primera: ActividadDto.from(actividades.primera),
      segunda: ActividadDto.from(actividades.segunda),
      unidades: unidadesDeEstado(agentes).map(unidadDto),
      totales: totalesDelAnio(agentes, segunda.unidades).map((t) => ({
        ...t,
        unidad: unidadDto(t.unidad),
      })),
      agentes: items.map((a) => ({ ...a, unidad: unidadDto(a.unidad) })),
    };
  }

  /** `.xlsx` con los Pendientes de la Actividad, con el filtro de Unidad aplicado. */
  /**
   * Elimina la Actividad para poder volver a importarla: borra todas sus Sesiones (del Excel y
   * manuales), sus Convocatorias y sus Sesiones eliminadas, y los Agentes que se quedan sin
   * ninguna Sesión. Las Bajas, Equivalencias, Unidades y Agentes borrados no se tocan.
   */
  async eliminar(consultada: Actividad): Promise<ActividadEliminadaDto> {
    const enActividad = { actividadAnio: consultada.anio, actividadNumero: consultada.numero };
    const { desde, hasta } = periodoDeActividad(consultada);
    return this.prisma.$transaction(async (tx) => {
      const sesiones = await tx.sesion.deleteMany({ where: enActividad });
      const convocatorias = await tx.convocatoria.deleteMany({ where: enActividad });
      await tx.sesionEliminada.deleteMany({ where: { fecha: { gte: desde, lte: hasta } } });
      const agentes = await tx.agente.deleteMany({ where: { sesiones: { none: {} } } });
      return {
        sesiones: sesiones.count,
        convocatorias: convocatorias.count,
        agentes: agentes.count,
      };
    });
  }

  async pendientesXlsx(consultada: Actividad, unidad?: string): Promise<Buffer> {
    const { estados } = await this.calcularEstado(consultada);
    return libroDePendientes(filtrarEstado(estados, { unidad, soloPendientes: true }));
  }

  /**
   * Estado de cada Agente con Sesiones en la Actividad, las Unidades con sus cifras y las Bajas
   * de todos los Agentes por TIP.
   */
  private async calcularEstado(consultada: Actividad): Promise<{
    estados: EstadoDeAgente[];
    unidades: UnidadConCifras[];
    bajasDe: Map<string, PeriodoDeBaja[]>;
  }> {
    const enActividad = { actividadAnio: consultada.anio, actividadNumero: consultada.numero };
    const agentes = await this.prisma.agente.findMany({
      where: { sesiones: { some: enActividad } },
      include: { sesiones: { where: enActividad, include: { unidad: true } } },
    });

    const [convocatorias, unidades, bajas] = await Promise.all([
      this.prisma.convocatoria.findMany({ where: { ...enActividad, tip: { not: null } } }),
      this.prisma.unidad
        .findMany()
        .then((todas) => todas.map((u) => ({ ...u, ...cifrasQueValen(u) }))),
      // Son pocas: se leen todas y la regla del solape decide.
      this.prisma.baja.findMany(),
    ]);

    const bajasDe = bajasPorTip(bajas);
    const estados = estadoDeActividad(
      consultada,
      agentes.map((a) => ({
        ...a,
        bajas: bajasDe.get(a.tip) ?? [],
        sesiones: a.sesiones.map((s) => ({
          fecha: s.fecha,
          practica: s.practica,
          unidad: s.unidad,
          actividad: actividad(s.actividadAnio, s.actividadNumero),
        })),
      })),
      convocatorias.map((c) => ({
        tip: c.tip ?? "",
        fecha: c.fecha,
        practica: c.practica,
        actividad: actividad(c.actividadAnio, c.actividadNumero),
      })),
    );
    return { estados, unidades, bajasDe };
  }
}

function unidadDto(unidad: UnidadDeAgente): UnidadDto {
  return { codigo: unidad.codigo, nombre: unidad.nombre, burocratica: unidad.burocratica };
}

function actividad(anio: number, numero: number): Actividad {
  return { anio, numero: numero === 1 ? 1 : 2 };
}
