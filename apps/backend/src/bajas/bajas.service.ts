import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { normalizarTip } from "../libro/interpretacion/tip";
import { PrismaService } from "../prisma/prisma.service";
import type { BajaDto, PeriodoDeBajaDto } from "./dto/baja.dto";

/** Bajas de los Agentes. Las importaciones no las tocan: solo se cambian aquí. */
@Injectable()
export class BajasService {
  constructor(private readonly prisma: PrismaService) {}

  /** Bajas del Agente, de la más reciente a la más antigua. */
  async listar(tip: string): Promise<BajaDto[]> {
    const normalizado = await this.agenteExistente(tip);
    return this.prisma.baja.findMany({
      where: { tip: normalizado },
      orderBy: [{ desde: "desc" }, { id: "desc" }],
    });
  }

  async crear(tip: string, periodo: PeriodoDeBajaDto): Promise<BajaDto> {
    const normalizado = await this.agenteExistente(tip);
    return this.prisma.baja.create({ data: { tip: normalizado, ...periodoValido(periodo) } });
  }

  async modificar(id: number, periodo: PeriodoDeBajaDto): Promise<BajaDto> {
    await this.existente(id);
    return this.prisma.baja.update({ where: { id }, data: periodoValido(periodo) });
  }

  async borrar(id: number): Promise<void> {
    await this.existente(id);
    await this.prisma.baja.delete({ where: { id } });
  }

  private async agenteExistente(tip: string): Promise<string> {
    const normalizado = normalizarTip(tip);
    const agente = await this.prisma.agente.findUnique({ where: { tip: normalizado } });
    if (!agente) throw new NotFoundException("Agente no encontrado");
    return normalizado;
  }

  private async existente(id: number): Promise<void> {
    const baja = await this.prisma.baja.findUnique({ where: { id } });
    if (!baja) throw new NotFoundException("Baja no encontrada");
  }
}

/** Comprueba que las fechas existen y que hasta no es anterior a desde. */
function periodoValido({ desde, hasta }: PeriodoDeBajaDto): {
  desde: string;
  hasta: string | null;
} {
  if (!fechaReal(desde)) throw new BadRequestException("La fecha desde no existe");
  if (hasta != null && !fechaReal(hasta)) throw new BadRequestException("La fecha hasta no existe");
  if (hasta != null && hasta < desde) {
    throw new BadRequestException("La fecha hasta no puede ser anterior a la fecha desde");
  }
  return { desde, hasta: hasta ?? null };
}

function fechaReal(fecha: string): boolean {
  const dia = new Date(`${fecha}T00:00:00Z`);
  return !Number.isNaN(dia.getTime()) && dia.toISOString().slice(0, 10) === fecha;
}
