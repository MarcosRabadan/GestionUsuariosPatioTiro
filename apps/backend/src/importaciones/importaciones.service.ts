import { randomUUID } from "node:crypto";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import {
  interpretarLibro,
  type LibroInterpretado,
  type SesionInterpretada,
} from "../libro/interpretacion/interpretar-libro";
import {
  aplicarEquivalencias,
  detectarTipsDudosos,
  resolverTip,
  type CasoDudoso,
} from "../libro/interpretacion/tips-dudosos";
import type { ConvocatoriaInterpretada } from "../libro/interpretacion/cuadrante";
import type { Practica } from "../libro/interpretacion/observaciones";
import { UNIDADES } from "../libro/interpretacion/unidades";
import { leerLibro, LibroIlegibleError } from "../libro/lector-libro";
import { PrismaService } from "../prisma/prisma.service";
import { compararSesiones, type SesionGuardada } from "./cambios";
import { libroParaGuardar } from "../agentes-borrados/libro-guardado";
import { datosDeImportacion, nombreDelExcel } from "../agentes/datos-editados";
import { aplicarCorrecciones, sinAgentesBorrados, type Correcciones } from "./correcciones";
import type {
  DecisionTipDudosoDto,
  ImportacionDto,
  ImportacionPendienteDto,
  TipDudosoDto,
  UltimaImportacionDto,
} from "./dto/importacion.dto";
import { resolverDecisiones } from "./tips-dudosos";

interface ImportacionPendiente {
  id: string;
  nombreFichero: string;
  /** Con las Equivalencias de TIP guardadas ya aplicadas. */
  libro: LibroInterpretado;
  tipsDudosos: CasoDudoso[];
}

/**
 * Importación en dos pasos: subir (interpreta el libro y lo guarda en memoria) y confirmar
 * (sustituye las Sesiones de origen EXCEL y todas las Convocatorias, del Cuadrante y del Anexo de
 * Extensible, en una sola transacción).
 * Las correcciones a mano (Agentes borrados, Sesiones eliminadas y manuales) se respetan: ver
 * `correcciones.ts`. Solo hay una importación pendiente: una subida nueva descarta la anterior.
 * La app tiene un solo proceso (ADR 0001), así que
 * basta con guardarla en memoria.
 */
@Injectable()
export class ImportacionesService {
  private pendiente: ImportacionPendiente | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async subir(nombreFichero: string, contenido: Buffer): Promise<ImportacionPendienteDto> {
    let libro: LibroInterpretado;
    try {
      libro = interpretarLibro(leerLibro(contenido));
    } catch (error) {
      if (error instanceof LibroIlegibleError) throw new BadRequestException(error.message);
      throw error;
    }
    if (libro.registrosDeUnidad.length === 0) {
      throw new BadRequestException("El libro no tiene ninguna pestaña de Registro de Unidad");
    }

    // Las Equivalencias guardadas se aplican solas; luego se buscan los TIP dudosos que quedan.
    const equivalencias = await this.equivalencias();
    libro = conEquivalencias(libro, equivalencias);
    const [guardados, revisados, sesionesGuardadas, correcciones] = await Promise.all([
      this.prisma.agente.findMany({
        select: {
          tip: true,
          apellidos: true,
          nombre: true,
          apellidosExcel: true,
          nombreExcel: true,
        },
      }),
      this.prisma.tipDudosoRevisado.findMany({ select: { clave: true } }),
      this.sesionesGuardadas(),
      leerCorrecciones(this.prisma, equivalencias),
    ]);
    const corregidas = aplicarCorrecciones(libro.sesiones, correcciones);
    // De un Agente borrado no se pregunta nada: sus filas se ignoran.
    const tipsDudosos = detectarTipsDudosos(
      sinAgentesBorrados(libro.sesiones, correcciones.agentesBorrados),
      // Se comparan con el nombre que trae el Excel, no con el corregido a mano: si no, una
      // corrección haría preguntar un TIP dudoso en cada importación.
      guardados
        .filter((a) => !equivalencias.has(a.tip))
        .map((a) => ({ tip: a.tip, ...nombreDelExcel(a) })),
      new Set(revisados.map((r) => r.clave)),
    );

    this.pendiente = { id: randomUUID(), nombreFichero, libro, tipsDudosos };
    return {
      id: this.pendiente.id,
      nombreFichero,
      sesiones: libro.sesiones.length,
      agentes: new Set(libro.sesiones.map((s) => s.tip)).size,
      porPractica: {
        tiro: libro.sesiones.filter((s) => s.practica === "TIRO").length,
        patio: libro.sesiones.filter((s) => s.practica === "PATIO").length,
        extensible: libro.sesiones.filter((s) => s.practica === "EXTENSIBLE").length,
      },
      registrosDeUnidad: libro.registrosDeUnidad,
      avisos: libro.avisos,
      cuadrante: libro.cuadrante?.pestana ?? null,
      mesCuadrante: libro.cuadrante?.mes ?? null,
      convocatorias: libro.cuadrante?.convocatorias.filter((c) => c.tip !== null).length ?? 0,
      plazasLibres: libro.cuadrante?.convocatorias.filter((c) => c.tip === null).length ?? 0,
      ...resumenAnexoExtensible(libro),
      tipsDudosos: tipsDudosos.map(tipDudosoDto),
      ignoradas: corregidas.ignoradas,
      // Con lo que se sabe al subir: las decisiones sobre TIP dudosos aún no están tomadas.
      // Lo que queda guardado son las Sesiones del Excel corregidas más las manuales.
      cambios: compararSesiones(
        [...corregidas.sesiones, ...correcciones.sesionesManuales],
        sesionesGuardadas,
      ),
    };
  }

  /** Descarta la importación pendiente sin guardar nada. */
  cancelar(id: string): void {
    if (!this.pendiente || this.pendiente.id !== id) {
      throw new NotFoundException("No hay ninguna importación pendiente con ese identificador");
    }
    this.pendiente = null;
  }

  /** La última importación confirmada, o null si no hay ninguna. */
  async ultima(): Promise<UltimaImportacionDto> {
    const ultima = await this.prisma.importacion.findFirst({
      orderBy: [{ fecha: "desc" }, { id: "desc" }],
    });
    return {
      importacion: ultima && {
        fecha: ultima.fecha.toISOString(),
        nombreFichero: ultima.nombreFichero,
        sesiones: ultima.sesiones,
      },
    };
  }

  private async sesionesGuardadas(): Promise<SesionGuardada[]> {
    const sesiones = await this.prisma.sesion.findMany({
      select: {
        fecha: true,
        practica: true,
        agente: { select: { tip: true, apellidos: true, nombre: true } },
      },
    });
    return sesiones.map((s) => ({
      tip: s.agente.tip,
      apellidos: s.agente.apellidos,
      nombre: s.agente.nombre,
      fecha: s.fecha,
      practica: s.practica as Practica,
    }));
  }

  async confirmar(id: string, decisiones: DecisionTipDudosoDto[] = []): Promise<ImportacionDto> {
    const pendiente = this.pendiente;
    if (!pendiente || pendiente.id !== id) {
      throw new NotFoundException("No hay ninguna importación pendiente con ese identificador");
    }
    const { fusiones, revisados } = resolverDecisiones(pendiente.tipsDudosos, decisiones);
    const {
      sesiones: delExcel,
      cuadrante,
      anexoExtensible,
    } = conEquivalencias(pendiente.libro, fusiones);
    const guardadas = await this.equivalencias();

    const importacion = await this.prisma.$transaction(
      async (tx) => {
        // Catálogo y Presentes: los de la tabla del Cuadrante, si la trae.
        const cifras = cuadrante?.unidades.length
          ? new Map(cuadrante.unidades.map((u) => [u.unidad, u]))
          : null;
        for (const unidad of UNIDADES) {
          const deTabla = cifras?.get(unidad.codigo);
          const datos = {
            nombre: unidad.nombre,
            burocratica: unidad.burocratica,
            ...(cifras && {
              codigoCuadrante: deTabla?.codigo || null,
              catalogo: deTabla?.catalogo ?? null,
              presentes: deTabla?.presentes ?? null,
            }),
          };
          await tx.unidad.upsert({
            where: { codigo: unidad.codigo },
            create: { codigo: unidad.codigo, ...datos },
            update: datos,
          });
        }

        // Cada fusión aceptada es una Equivalencia de TIP. Las guardadas que llevaban a un TIP
        // que ahora es erróneo pasan a llevar al correcto, para que no haya cadenas.
        for (const [tipErroneo, correcto] of fusiones) {
          const tipCorrecto = resolverTip(correcto, guardadas);
          await tx.equivalenciaTip.upsert({
            where: { tipErroneo },
            create: { tipErroneo, tipCorrecto },
            update: { tipCorrecto },
          });
          await tx.equivalenciaTip.updateMany({
            where: { tipCorrecto: tipErroneo },
            data: { tipCorrecto },
          });
        }
        for (const { caso, decision } of revisados) {
          const [a, b] = caso.identidades;
          const datos = {
            tipo: caso.tipo,
            decision,
            tipA: a.tip,
            nombreA: `${a.apellidos} ${a.nombre}`.trim(),
            tipB: b.tip,
            nombreB: `${b.apellidos} ${b.nombre}`.trim(),
          };
          await tx.tipDudosoRevisado.upsert({
            where: { clave: caso.clave },
            create: { clave: caso.clave, ...datos },
            update: datos,
          });
        }
        // El Agente de un TIP erróneo deja de existir: sus Sesiones son ahora del correcto.
        const erroneos = await tx.equivalenciaTip.findMany();
        await tx.agente.deleteMany({ where: { tip: { in: erroneos.map((e) => e.tipErroneo) } } });

        // Las correcciones a mano, ya con todas las Equivalencias (las nuevas incluidas).
        const equivalencias = new Map(erroneos.map((e) => [e.tipErroneo, e.tipCorrecto]));
        const correcciones = await leerCorrecciones(tx, equivalencias);
        const { sesiones } = aplicarCorrecciones(delExcel, correcciones);

        // Los Agentes se mantienen; sus datos son los de su Sesión más reciente, salvo los
        // corregidos a mano, que mandan sobre el Excel.
        const existentes = new Map((await tx.agente.findMany()).map((a) => [a.tip, a]));
        const idPorTip = new Map<string, number>();
        for (const sesion of masRecientePorTip(sesiones)) {
          const datos = {
            apellidos: sesion.apellidos,
            nombre: sesion.nombre,
            empleo: sesion.empleo,
          };
          const agente = await tx.agente.upsert({
            where: { tip: sesion.tip },
            create: { tip: sesion.tip, ...datos },
            update: datosDeImportacion(existentes.get(sesion.tip) ?? null, datos),
          });
          idPorTip.set(sesion.tip, agente.id);
        }

        // Solo se sustituyen las Sesiones del Excel: las manuales no se tocan.
        await tx.sesion.deleteMany({ where: { origen: ORIGEN_EXCEL } });
        await tx.sesion.createMany({
          data: sesiones.map((s) => ({
            origen: ORIGEN_EXCEL,
            agenteId: idPorTip.get(s.tip)!,
            fecha: s.fecha,
            practica: s.practica,
            unidadCodigo: s.unidad,
            actividadAnio: s.actividad.anio,
            actividadNumero: s.actividad.numero,
            pestana: s.pestana,
            fila: s.fila,
          })),
        });

        await tx.convocatoria.deleteMany();
        await tx.convocatoria.createMany({
          data: convocatoriasAGuardar(cuadrante, anexoExtensible)
            .filter(({ c }) => sinAgentesBorrados([c], correcciones.agentesBorrados).length > 0)
            .map(({ origen, c }) => ({
              origen,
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

        // Solo se guarda el último libro, el que sirve para recuperar Agentes borrados.
        await tx.importacion.updateMany({ data: { libro: null } });
        return tx.importacion.create({
          data: {
            nombreFichero: pendiente.nombreFichero,
            sesiones: sesiones.length,
            libro: libroParaGuardar(pendiente.libro),
          },
        });
      },
      { timeout: 60_000 },
    );

    this.pendiente = null;
    return {
      id: importacion.id,
      fecha: importacion.fecha.toISOString(),
      nombreFichero: importacion.nombreFichero,
      sesiones: importacion.sesiones,
      equivalenciasCreadas: fusiones.size,
    };
  }

  /** Equivalencias de TIP guardadas: TIP erróneo → TIP correcto. */
  private async equivalencias(): Promise<Map<string, string>> {
    const filas = await this.prisma.equivalenciaTip.findMany();
    return new Map(filas.map((e) => [e.tipErroneo, e.tipCorrecto]));
  }
}

const ORIGEN_EXCEL = "EXCEL";

/**
 * Agentes borrados, Sesiones eliminadas y manuales guardadas, con el TIP resuelto con las Equivalencias para
 * compararlas con las del Excel (que ya las llevan aplicadas).
 */
async function leerCorrecciones(
  db: Prisma.TransactionClient,
  equivalencias: ReadonlyMap<string, string>,
): Promise<Correcciones> {
  const [borrados, eliminadas, manuales] = await Promise.all([
    db.agenteBorrado.findMany({ select: { tip: true } }),
    db.sesionEliminada.findMany({ select: { tip: true, fecha: true, practica: true } }),
    db.sesion.findMany({
      where: { origen: { not: ORIGEN_EXCEL } },
      select: { fecha: true, practica: true, agente: { select: { tip: true } } },
    }),
  ]);
  return {
    agentesBorrados: borrados.map((b) => resolverTip(b.tip, equivalencias)),
    sesionesEliminadas: eliminadas.map((e) => ({
      tip: resolverTip(e.tip, equivalencias),
      fecha: e.fecha,
      practica: e.practica as Practica,
    })),
    sesionesManuales: manuales.map((m) => ({
      tip: resolverTip(m.agente.tip, equivalencias),
      fecha: m.fecha,
      practica: m.practica as Practica,
    })),
  };
}

/** El libro con los TIP erróneos cambiados por los correctos, en Sesiones y Convocatorias. */
function conEquivalencias(
  libro: LibroInterpretado,
  equivalencias: ReadonlyMap<string, string>,
): LibroInterpretado {
  return {
    ...libro,
    sesiones: aplicarEquivalencias(libro.sesiones, equivalencias),
    cuadrante: libro.cuadrante && {
      ...libro.cuadrante,
      convocatorias: aplicarEquivalencias(libro.cuadrante.convocatorias, equivalencias),
    },
    anexoExtensible: libro.anexoExtensible && {
      ...libro.anexoExtensible,
      convocatorias: aplicarEquivalencias(libro.anexoExtensible.convocatorias, equivalencias),
    },
  };
}

/** De dónde viene una Convocatoria guardada. */
type OrigenDeConvocatoria = "CUADRANTE" | "ANEXO_EXTENSIBLE";

/** Las Convocatorias del Cuadrante y del Anexo de Extensible, cada una con su origen. */
function convocatoriasAGuardar(
  cuadrante: LibroInterpretado["cuadrante"],
  anexoExtensible: LibroInterpretado["anexoExtensible"],
): { origen: OrigenDeConvocatoria; c: ConvocatoriaInterpretada }[] {
  return [
    ...(cuadrante?.convocatorias ?? []).map((c) => ({ origen: "CUADRANTE" as const, c })),
    ...(anexoExtensible?.convocatorias ?? []).map((c) => ({
      origen: "ANEXO_EXTENSIBLE" as const,
      c,
    })),
  ];
}

/** Lo que el resumen de la subida dice del Anexo de Extensible. */
function resumenAnexoExtensible(libro: LibroInterpretado) {
  const convocatorias = libro.anexoExtensible?.convocatorias ?? [];
  return {
    anexoExtensible: libro.anexoExtensible?.pestana ?? null,
    convocadosExtensible: convocatorias.filter((c) => c.tip !== null).length,
    plazasLibresExtensible: convocatorias.filter((c) => c.tip === null).length,
  };
}

function tipDudosoDto(caso: CasoDudoso): TipDudosoDto {
  return { id: caso.clave, tipo: caso.tipo, identidades: caso.identidades };
}

/** La Sesión más reciente de cada TIP (a igual fecha, la última que aparece en el libro). */
export function masRecientePorTip(sesiones: SesionInterpretada[]): SesionInterpretada[] {
  const porTip = new Map<string, SesionInterpretada>();
  for (const sesion of sesiones) {
    const actual = porTip.get(sesion.tip);
    if (!actual || sesion.fecha >= actual.fecha) porTip.set(sesion.tip, sesion);
  }
  return [...porTip.values()];
}
