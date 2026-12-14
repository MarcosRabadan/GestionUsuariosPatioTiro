import { Injectable, NotFoundException } from "@nestjs/common";
import { normalizarTip } from "../libro/interpretacion/tip";
import { PrismaService } from "../prisma/prisma.service";
import type { EquivalenciaTipDto, TipDudosoRevisadoDto } from "./dto/equivalencia.dto";

/**
 * Equivalencias de TIP y TIP dudosos revisados. Se crean al confirmar una importación; aquí
 * solo se consultan y se borran. Borrar una hace que la siguiente importación vuelva a tratar
 * los dos TIP por separado y a preguntar.
 */
@Injectable()
export class EquivalenciasService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(): Promise<EquivalenciaTipDto[]> {
    const equivalencias = await this.prisma.equivalenciaTip.findMany({
      orderBy: { tipErroneo: "asc" },
    });
    const agentes = await this.prisma.agente.findMany({
      where: { tip: { in: equivalencias.map((e) => e.tipCorrecto) } },
    });
    const porTip = new Map(agentes.map((a) => [a.tip, a]));
    return equivalencias.map((e) => ({
      tipErroneo: e.tipErroneo,
      tipCorrecto: e.tipCorrecto,
      apellidos: porTip.get(e.tipCorrecto)?.apellidos ?? null,
      nombre: porTip.get(e.tipCorrecto)?.nombre ?? null,
      creada: e.creada.toISOString(),
    }));
  }

  async borrar(tipErroneo: string): Promise<void> {
    const { count } = await this.prisma.equivalenciaTip.deleteMany({
      where: { tipErroneo: normalizarTip(tipErroneo) },
    });
    if (count === 0) throw new NotFoundException("No hay ninguna Equivalencia con ese TIP");
  }

  async listarRevisados(): Promise<TipDudosoRevisadoDto[]> {
    const revisados = await this.prisma.tipDudosoRevisado.findMany({ orderBy: { id: "asc" } });
    return revisados.map(({ clave: _clave, creado, ...r }) => ({
      ...r,
      creado: creado.toISOString(),
    }));
  }

  async borrarRevisado(id: number): Promise<void> {
    const { count } = await this.prisma.tipDudosoRevisado.deleteMany({ where: { id } });
    if (count === 0) throw new NotFoundException("No hay ningún TIP dudoso revisado con ese id");
  }
}
