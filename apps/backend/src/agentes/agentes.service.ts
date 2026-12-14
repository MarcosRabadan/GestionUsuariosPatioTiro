import { Injectable, NotFoundException } from "@nestjs/common";
import { ActividadDto } from "../actividades/dto/actividad.dto";
import { fechasDeExtensible } from "../actividades/estado-actividad";
import { normalizarTip } from "../libro/interpretacion/tip";
import { PrismaService } from "../prisma/prisma.service";
import {
  datosCorregidos,
  datosEditados,
  volverAlExcel,
  type CampoEditable,
  type DatosGuardados,
} from "./datos-editados";
import type { EditarDatosAgenteDto } from "./dto/editar-datos.dto";
import type { FichaAgenteDto } from "./dto/ficha-agente.dto";
import { fichaDeAgente, type OrigenDeSesion } from "./ficha-agente";

@Injectable()
export class AgentesService {
  constructor(private readonly prisma: PrismaService) {}

  /** «Editar datos»: corrige a mano apellidos, nombre o Empleo. Mandan sobre el Excel. */
  async editarDatos(tip: string, correccion: EditarDatosAgenteDto): Promise<FichaAgenteDto> {
    const agente = await this.datosGuardados(tip);
    await this.prisma.agente.update({
      where: { tip: agente.tip },
      data: datosCorregidos(agente, correccion),
    });
    return this.ficha(agente.tip);
  }

  /** Deshace la corrección de un campo: desde ahora vuelve a mandar el Excel. */
  async volverAlExcel(tip: string, campo: CampoEditable): Promise<FichaAgenteDto> {
    const agente = await this.datosGuardados(tip);
    await this.prisma.agente.update({
      where: { tip: agente.tip },
      data: volverAlExcel(agente, campo),
    });
    return this.ficha(agente.tip);
  }

  private async datosGuardados(tip: string): Promise<DatosGuardados & { tip: string }> {
    const agente = await this.prisma.agente.findUnique({ where: { tip: normalizarTip(tip) } });
    if (!agente) throw new NotFoundException("Agente no encontrado");
    return agente;
  }

  async ficha(tip: string): Promise<FichaAgenteDto> {
    const agente = await this.prisma.agente.findUnique({
      where: { tip: normalizarTip(tip) },
      include: { sesiones: { include: { unidad: true } } },
    });
    if (!agente) throw new NotFoundException("Agente no encontrado");
    const eliminadas = await this.prisma.sesionEliminada.findMany({
      where: { tip: agente.tip },
      orderBy: [{ fecha: "asc" }, { practica: "asc" }],
    });
    const convocatorias = await this.prisma.convocatoria.findMany({
      where: { tip: agente.tip, practica: "EXTENSIBLE" },
      select: { tip: true, fecha: true, practica: true },
    });
    const unidades = new Map(
      (await this.prisma.unidad.findMany()).map((u) => [u.codigo, unidad(u)]),
    );

    const ficha = fichaDeAgente({
      ...agente,
      sesiones: agente.sesiones.map((s) => ({
        id: s.id,
        fecha: s.fecha,
        practica: s.practica,
        unidad: unidad(s.unidad),
        actividad: { anio: s.actividadAnio, numero: s.actividadNumero === 1 ? 1 : 2 },
        origen: s.origen as OrigenDeSesion,
      })),
    });
    return {
      ...ficha,
      datosEditados: datosEditados(agente),
      actividades: ficha.actividades.map((g) => ({
        actividad: ActividadDto.from(g.actividad),
        sesiones: g.sesiones,
      })),
      sesionesEliminadas: eliminadas.map((e) => ({
        id: e.id,
        fecha: e.fecha,
        practica: e.practica,
        unidad: unidades.get(e.unidadCodigo) ?? {
          codigo: e.unidadCodigo,
          nombre: e.unidadCodigo,
          burocratica: false,
        },
      })),
      convocadoAExtensible: fechasDeExtensible(
        convocatorias.map((c) => ({ ...c, tip: c.tip ?? "" })),
        agente.tip,
        agente.sesiones.filter((s) => s.practica === "EXTENSIBLE").map((s) => s.fecha),
      ),
    };
  }
}

function unidad(u: { codigo: string; nombre: string; burocratica: boolean }) {
  return { codigo: u.codigo, nombre: u.nombre, burocratica: u.burocratica };
}
