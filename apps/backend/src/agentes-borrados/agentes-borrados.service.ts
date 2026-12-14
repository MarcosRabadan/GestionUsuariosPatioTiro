import { Injectable, NotFoundException } from "@nestjs/common";
import { actividadDeFecha } from "../actividades/calendario";
import { aplicarCorrecciones } from "../importaciones/correcciones";
import { datosDeImportacion, type DatosGuardados } from "../agentes/datos-editados";
import { masRecientePorTip } from "../importaciones/importaciones.service";
import type { Practica } from "../libro/interpretacion/observaciones";
import { normalizarTip } from "../libro/interpretacion/tip";
import { aplicarEquivalencias } from "../libro/interpretacion/tips-dudosos";
import { PrismaService } from "../prisma/prisma.service";
import type { AgenteBorradoDto } from "./dto/agente-borrado.dto";
import { leerLibroGuardado, type SesionManualGuardada } from "./libro-guardado";

const ORIGEN_EXCEL = "EXCEL";
const ORIGEN_MANUAL = "MANUAL";

/**
 * Agentes borrados. Borrar quita de verdad la fila del Agente, sus Sesiones y sus
 * Convocatorias, así que desaparece de todas las listas, cifras y exportaciones sin que ninguna
 * consulta tenga que filtrarlo. Lo que no se puede volver a sacar del Excel (sus datos y sus
 * Sesiones manuales) se guarda en `AgenteBorrado`; sus Sesiones eliminadas y Bajas van por TIP y
 * se quedan como estaban. La importación ignora sus filas (ver `importaciones/correcciones.ts`).
 */
@Injectable()
export class AgentesBorradosService {
  constructor(private readonly prisma: PrismaService) {}

  async borrar(tip: string): Promise<void> {
    const agente = await this.prisma.agente.findUnique({
      where: { tip: normalizarTip(tip) },
      include: { sesiones: true },
    });
    if (!agente) throw new NotFoundException("Agente no encontrado");

    const manuales: SesionManualGuardada[] = agente.sesiones
      .filter((s) => s.origen !== ORIGEN_EXCEL)
      .map((s) => ({ fecha: s.fecha, practica: s.practica, unidadCodigo: s.unidadCodigo }));
    const datos = {
      apellidos: agente.apellidos,
      nombre: agente.nombre,
      empleo: agente.empleo,
      apellidosExcel: agente.apellidosExcel,
      nombreExcel: agente.nombreExcel,
      empleoExcel: agente.empleoExcel,
      sesiones: agente.sesiones.length,
      sesionesManuales: JSON.stringify(manuales),
      borrado: new Date(),
    };

    await this.prisma.$transaction(async (tx) => {
      await tx.agenteBorrado.upsert({
        where: { tip: agente.tip },
        create: { tip: agente.tip, ...datos },
        update: datos,
      });
      await tx.convocatoria.deleteMany({ where: { tip: agente.tip } });
      // Sus Sesiones se borran en cascada.
      await tx.agente.delete({ where: { id: agente.id } });
    });
  }

  async listar(): Promise<AgenteBorradoDto[]> {
    const borrados = await this.prisma.agenteBorrado.findMany({
      orderBy: [{ borrado: "desc" }, { apellidos: "asc" }],
    });
    return borrados.map((b) => ({
      tip: b.tip,
      apellidos: b.apellidos,
      nombre: b.nombre,
      empleo: b.empleo,
      sesiones: b.sesiones,
      borrado: b.borrado.toISOString(),
    }));
  }

  /**
   * Lo vuelve a crear con sus Sesiones y Convocatorias del último libro importado, con las
   * correcciones de ahora (Equivalencias de TIP y Sesiones eliminadas), más sus Sesiones
   * manuales. Si el último libro ya no lo trae, vuelve solo con las manuales.
   */
  async recuperar(tip: string): Promise<void> {
    const borrado = await this.prisma.agenteBorrado.findUnique({
      where: { tip: normalizarTip(tip) },
    });
    if (!borrado) throw new NotFoundException("No hay ningún Agente borrado con ese TIP");

    const [ultima, equivalencias, eliminadas] = await Promise.all([
      this.prisma.importacion.findFirst({
        where: { libro: { not: null } },
        orderBy: [{ fecha: "desc" }, { id: "desc" }],
        select: { libro: true },
      }),
      this.prisma.equivalenciaTip.findMany(),
      this.prisma.sesionEliminada.findMany({
        where: { tip: borrado.tip },
        select: { tip: true, fecha: true, practica: true },
      }),
    ]);
    const libro = leerLibroGuardado(ultima?.libro);
    const porTip = new Map(equivalencias.map((e) => [e.tipErroneo, e.tipCorrecto]));
    const suyas = <F extends { tip: string | null }>(filas: F[]) =>
      aplicarEquivalencias(filas, porTip).filter((f) => f.tip === borrado.tip);

    const manuales = JSON.parse(borrado.sesionesManuales) as SesionManualGuardada[];
    const { sesiones } = aplicarCorrecciones(suyas(libro.sesiones), {
      agentesBorrados: [],
      sesionesEliminadas: eliminadas.map((e) => ({ ...e, practica: e.practica as Practica })),
      sesionesManuales: manuales.map((m) => ({
        tip: borrado.tip,
        fecha: m.fecha,
        practica: m.practica as Practica,
      })),
    });
    const convocatorias = suyas(libro.convocatorias);
    // Sus datos como estaban al borrarlo, con sus correcciones a mano; si el libro lo trae,
    // el libro manda en lo que no está corregido.
    const guardados: DatosGuardados = {
      apellidos: borrado.apellidos,
      nombre: borrado.nombre,
      empleo: borrado.empleo,
      apellidosExcel: borrado.apellidosExcel,
      nombreExcel: borrado.nombreExcel,
      empleoExcel: borrado.empleoExcel,
    };
    const delLibro = masRecientePorTip(sesiones)[0];
    const datos = delLibro
      ? { ...guardados, ...datosDeImportacion(guardados, delLibro) }
      : guardados;

    await this.prisma.$transaction(async (tx) => {
      await tx.agenteBorrado.delete({ where: { tip: borrado.tip } });
      const agente = await tx.agente.upsert({
        where: { tip: borrado.tip },
        create: { tip: borrado.tip, ...datos },
        update: datos,
      });

      await tx.sesion.createMany({
        data: [
          ...sesiones.map((s) => ({
            origen: ORIGEN_EXCEL,
            agenteId: agente.id,
            fecha: s.fecha,
            practica: s.practica,
            unidadCodigo: s.unidad,
            actividadAnio: s.actividad.anio,
            actividadNumero: s.actividad.numero,
            pestana: s.pestana,
            fila: s.fila,
          })),
          ...manuales.flatMap((m) => {
            const actividad = actividadDeFecha(m.fecha);
            if (!actividad) return [];
            return [
              {
                origen: ORIGEN_MANUAL,
                agenteId: agente.id,
                fecha: m.fecha,
                practica: m.practica,
                unidadCodigo: m.unidadCodigo,
                actividadAnio: actividad.anio,
                actividadNumero: actividad.numero,
              },
            ];
          }),
        ],
      });

      await tx.convocatoria.deleteMany({ where: { tip: borrado.tip } });
      await tx.convocatoria.createMany({
        data: convocatorias.map((c) => ({
          tip: c.tip,
          apellidos: c.apellidos,
          nombre: c.nombre,
          empleo: c.empleo,
          fecha: c.fecha,
          practica: c.practica,
          unidadCodigo: c.unidad,
          actividadAnio: c.actividad.anio,
          actividadNumero: c.actividad.numero,
          pestana: c.pestana,
          fila: c.fila,
        })),
      });
    });
  }
}
