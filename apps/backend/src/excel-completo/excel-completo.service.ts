import { Injectable } from "@nestjs/common";
import { leerLibroGuardado } from "../agentes-borrados/libro-guardado";
import { escribirLibro } from "../libro/escritor-libro";
import { PrismaService } from "../prisma/prisma.service";
import { cifrasQueValen } from "../unidades/cifras";
import {
  hojasDelLibroCompleto,
  mesDeConvocatorias,
  type ConvocatoriaAExportar,
} from "./libro-completo";

/**
 * Excel completo: el estado actual, con las correcciones a mano, en un libro con la misma
 * estructura que el mensual (ver `libro-completo.ts`).
 */
@Injectable()
export class ExcelCompletoService {
  constructor(private readonly prisma: PrismaService) {}

  async libro(): Promise<Buffer> {
    const [sesiones, bajas, unidades, convocatorias, ultima] = await Promise.all([
      // Las eliminadas y las de Agentes borrados ya no están en la tabla.
      this.prisma.sesion.findMany({ include: { agente: true } }),
      this.prisma.baja.findMany(),
      this.prisma.unidad.findMany(),
      this.prisma.convocatoria.findMany({ orderBy: [{ fila: "asc" }, { id: "asc" }] }),
      this.prisma.importacion.findFirst({
        where: { libro: { not: null } },
        orderBy: [{ fecha: "desc" }, { id: "desc" }],
      }),
    ]);
    const guardado = leerLibroGuardado(ultima?.libro);

    const aExportar = (c: (typeof convocatorias)[number]): ConvocatoriaAExportar => ({
      tip: c.tip,
      apellidos: c.apellidos,
      nombre: c.nombre,
      empleo: c.empleo,
      fecha: c.fecha,
      practica: c.practica,
      unidad: c.unidadCodigo,
    });
    const delCuadrante = convocatorias.filter((c) => c.origen === "CUADRANTE");
    const delAnexo = convocatorias.filter((c) => c.origen === "ANEXO_EXTENSIBLE");

    const pestanaCuadrante = guardado.cuadrante?.pestana ?? delCuadrante[0]?.pestana;
    const mesCuadrante = guardado.cuadrante?.mes ?? mesDeConvocatorias(delCuadrante);
    const hayAnexo = Boolean(guardado.anexoExtensible) || delAnexo.length > 0;
    const mesAnexo = guardado.anexoExtensible?.mes ?? mesDeConvocatorias(delAnexo);

    // El Extensible que sale del Anexo vuelve al Anexo, no al Registro de Unidad.
    const enElAnexo = new Set(delAnexo.map((c) => `${c.tip}|${c.fecha}`));
    const hojas = hojasDelLibroCompleto({
      sesiones: sesiones
        .filter(
          (s) => !(s.practica === "EXTENSIBLE" && enElAnexo.has(`${s.agente.tip}|${s.fecha}`)),
        )
        .map((s) => ({
          tip: s.agente.tip,
          apellidos: s.agente.apellidos,
          nombre: s.agente.nombre,
          empleo: s.agente.empleo,
          fecha: s.fecha,
          practica: s.practica,
          unidad: s.unidadCodigo,
        })),
      bajas,
      unidades: unidades.map((u) => ({
        codigo: u.codigo,
        nombre: u.nombre,
        codigoCuadrante: u.codigoCuadrante,
        ...cifrasQueValen(u),
      })),
      cuadrante:
        pestanaCuadrante && mesCuadrante
          ? {
              pestana: pestanaCuadrante,
              mes: mesCuadrante,
              convocatorias: delCuadrante.map(aExportar),
            }
          : null,
      anexoExtensible:
        hayAnexo && mesAnexo ? { mes: mesAnexo, convocatorias: delAnexo.map(aExportar) } : null,
    });
    return escribirLibro(hojas);
  }
}

/** `excel-completo-2026-12-13.xlsx`, con la fecha del día. */
export function nombreDeFichero(hoy: Date = new Date()): string {
  return `excel-completo-${hoy.toISOString().slice(0, 10)}.xlsx`;
}
