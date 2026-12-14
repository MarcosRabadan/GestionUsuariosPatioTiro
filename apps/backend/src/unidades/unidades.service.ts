import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { Cifra } from "./cifras";
import { UnidadConCifrasDto, type CorregirUnidadDto } from "./dto/unidad-con-cifras.dto";

/**
 * Catálogo y Presentes de las Unidades. La importación guarda los del Excel; aquí se guardan
 * las correcciones a mano, que mandan sobre el Excel hasta que se vuelve a su valor.
 */
@Injectable()
export class UnidadesService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(): Promise<UnidadConCifrasDto[]> {
    const unidades = await this.prisma.unidad.findMany({ orderBy: { codigo: "asc" } });
    return unidades.map(UnidadConCifrasDto.from);
  }

  async corregir(codigo: string, correccion: CorregirUnidadDto): Promise<UnidadConCifrasDto> {
    await this.existe(codigo);
    const unidad = await this.prisma.unidad.update({
      where: { codigo },
      data: {
        ...(correccion.catalogo !== undefined && { catalogoCorregido: correccion.catalogo }),
        ...(correccion.presentes !== undefined && { presentesCorregido: correccion.presentes }),
      },
    });
    return UnidadConCifrasDto.from(unidad);
  }

  /** Borra la corrección: desde ahora vale otra vez el valor del Excel. */
  async volverAlExcel(codigo: string, cifra: Cifra): Promise<UnidadConCifrasDto> {
    await this.existe(codigo);
    const unidad = await this.prisma.unidad.update({
      where: { codigo },
      data: cifra === "catalogo" ? { catalogoCorregido: null } : { presentesCorregido: null },
    });
    return UnidadConCifrasDto.from(unidad);
  }

  private async existe(codigo: string): Promise<void> {
    const unidad = await this.prisma.unidad.findUnique({ where: { codigo } });
    if (!unidad) throw new NotFoundException("No hay ninguna Unidad con ese código");
  }
}
