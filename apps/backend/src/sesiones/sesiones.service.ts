import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma, Sesion } from "@prisma/client";
import { actividadDeFecha, type Actividad } from "../actividades/calendario";
import type { SesionDeFichaDto } from "../agentes/dto/ficha-agente.dto";
import type { OrigenDeSesion } from "../agentes/ficha-agente";
import { normalizarTip } from "../libro/interpretacion/tip";
import { PrismaService } from "../prisma/prisma.service";
import type { SesionManualDto } from "./dto/sesion-manual.dto";

const MANUAL: OrigenDeSesion = "MANUAL";

const NOMBRE_PRACTICA: Record<string, string> = {
  TIRO: "tiro",
  PATIO: "patio",
  EXTENSIBLE: "Extensible",
};

/**
 * Correcciones a mano de las Sesiones de un Agente, desde su ficha. Una Sesión eliminada se
 * reconoce por TIP, fecha y Práctica, y la importación la filtra hasta que se recupera; una
 * Sesión manual no la toca ninguna importación (ver `importaciones/correcciones.ts`).
 */
@Injectable()
export class SesionesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Añade una Sesión manual a un Agente que ya existe. */
  async anadir(tip: string, datos: SesionManualDto): Promise<SesionDeFichaDto> {
    const agente = await this.agente(tip);
    const actividad = actividadDe(datos.fecha);
    await this.comprobarQueNoLaTiene(agente.id, datos);
    const creada = await this.prisma.sesion.create({
      data: sesionManual(agente.id, datos, actividad),
      include: { unidad: true },
    });
    return sesionDto(creada);
  }

  /**
   * Cambia la Práctica, la fecha o la Unidad de una Sesión. Si es manual, se cambia sin más;
   * si viene del Excel, se elimina la original y se añade la corregida como Sesión manual.
   */
  async modificar(tip: string, id: number, datos: SesionManualDto): Promise<SesionDeFichaDto> {
    const agente = await this.agente(tip);
    const sesion = await this.sesion(agente.id, id);
    const actividad = actividadDe(datos.fecha);

    if (sesion.origen === MANUAL) {
      await this.comprobarQueNoLaTiene(agente.id, datos, { id: { not: sesion.id } });
      const cambiada = await this.prisma.sesion.update({
        where: { id: sesion.id },
        data: sesionManual(agente.id, datos, actividad),
        include: { unidad: true },
      });
      return sesionDto(cambiada);
    }

    // Las filas con la clave de la original se van a eliminar: no cuentan como repetidas.
    await this.comprobarQueNoLaTiene(agente.id, datos, {
      NOT: { fecha: sesion.fecha, practica: sesion.practica },
    });
    const corregida = await this.prisma.$transaction(async (tx) => {
      await eliminar(tx, agente.tip, sesion);
      return tx.sesion.create({
        data: sesionManual(agente.id, datos, actividad),
        include: { unidad: true },
      });
    });
    return sesionDto(corregida);
  }

  /** La convierte en Sesión eliminada: las importaciones siguientes ya no la meten. */
  async eliminar(tip: string, id: number): Promise<void> {
    const agente = await this.agente(tip);
    const sesion = await this.sesion(agente.id, id);
    await this.prisma.$transaction((tx) => eliminar(tx, agente.tip, sesion));
  }

  /** Vuelve a crear la Sesión eliminada tal como era, y las importaciones vuelven a meterla. */
  async recuperar(tip: string, id: number): Promise<void> {
    const agente = await this.agente(tip);
    const eliminada = await this.prisma.sesionEliminada.findFirst({
      where: { id, tip: agente.tip },
    });
    if (!eliminada) throw new NotFoundException("El Agente no tiene esa Sesión eliminada");
    const actividad = actividadDeFecha(eliminada.fecha);

    await this.prisma.$transaction(async (tx) => {
      await tx.sesionEliminada.delete({ where: { id: eliminada.id } });
      // Si entretanto se ha añadido la misma a mano, queda esa sola.
      const yaEsta = await tx.sesion.count({
        where: { agenteId: agente.id, fecha: eliminada.fecha, practica: eliminada.practica },
      });
      if (yaEsta > 0 || !actividad) return;
      await tx.sesion.create({
        data: {
          agenteId: agente.id,
          fecha: eliminada.fecha,
          practica: eliminada.practica,
          unidadCodigo: eliminada.unidadCodigo,
          actividadAnio: actividad.anio,
          actividadNumero: actividad.numero,
          origen: eliminada.origen,
          pestana: eliminada.pestana,
          fila: eliminada.fila,
        },
      });
    });
  }

  private async agente(tip: string) {
    const agente = await this.prisma.agente.findUnique({ where: { tip: normalizarTip(tip) } });
    if (!agente) throw new NotFoundException("Agente no encontrado");
    return agente;
  }

  private async sesion(agenteId: number, id: number): Promise<Sesion> {
    const sesion = await this.prisma.sesion.findFirst({ where: { id, agenteId } });
    if (!sesion) throw new NotFoundException("El Agente no tiene esa Sesión");
    return sesion;
  }

  private async comprobarQueNoLaTiene(
    agenteId: number,
    { fecha, practica }: SesionManualDto,
    ademas: Prisma.SesionWhereInput = {},
  ): Promise<void> {
    const repetidas = await this.prisma.sesion.count({
      where: { agenteId, fecha, practica, ...ademas },
    });
    if (repetidas > 0) {
      throw new ConflictException(
        `El Agente ya tiene una Sesión de ${NOMBRE_PRACTICA[practica]} el ${fechaCorta(fecha)}`,
      );
    }
  }
}

/** Guarda la Sesión eliminada (con lo justo para recuperarla) y quita sus filas. */
async function eliminar(tx: Prisma.TransactionClient, tip: string, sesion: Sesion) {
  const datos = {
    unidadCodigo: sesion.unidadCodigo,
    origen: sesion.origen,
    pestana: sesion.pestana,
    fila: sesion.fila,
  };
  await tx.sesionEliminada.upsert({
    where: { tip_fecha_practica: { tip, fecha: sesion.fecha, practica: sesion.practica } },
    create: { tip, fecha: sesion.fecha, practica: sesion.practica, ...datos },
    update: datos,
  });
  await tx.sesion.deleteMany({
    where: { agenteId: sesion.agenteId, fecha: sesion.fecha, practica: sesion.practica },
  });
}

/** La Actividad de la fecha, o un 400 con un mensaje claro si no es válida o no cae en ninguna. */
function actividadDe(fecha: string): Actividad {
  const dia = new Date(`${fecha}T00:00:00Z`);
  if (Number.isNaN(dia.getTime()) || dia.toISOString().slice(0, 10) !== fecha) {
    throw new BadRequestException(`La fecha ${fecha} no existe`);
  }
  const actividad = actividadDeFecha(fecha);
  if (!actividad) {
    throw new BadRequestException(
      `La fecha ${fechaCorta(fecha)} no está en ninguna Actividad: en julio y agosto no hay Actividad`,
    );
  }
  return actividad;
}

function sesionManual(agenteId: number, datos: SesionManualDto, actividad: Actividad) {
  return {
    agenteId,
    fecha: datos.fecha,
    practica: datos.practica,
    unidadCodigo: datos.unidad,
    actividadAnio: actividad.anio,
    actividadNumero: actividad.numero,
    origen: MANUAL,
    pestana: null,
    fila: null,
  };
}

function sesionDto(
  s: Sesion & { unidad: { codigo: string; nombre: string; burocratica: boolean } },
): SesionDeFichaDto {
  return {
    id: s.id,
    fecha: s.fecha,
    practica: s.practica,
    unidad: { codigo: s.unidad.codigo, nombre: s.unidad.nombre, burocratica: s.unidad.burocratica },
    origen: s.origen as OrigenDeSesion,
  };
}

/** `2026-08-10` → `10/08/2026`. */
function fechaCorta(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}`;
}
