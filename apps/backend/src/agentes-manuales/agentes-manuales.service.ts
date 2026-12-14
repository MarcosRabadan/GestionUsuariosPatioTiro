import { BadRequestException, ConflictException, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { ActividadDto } from "../actividades/dto/actividad.dto";
import {
  actividadDeFecha,
  actividadesElegibles,
  nombreDeActividad,
  periodoDeActividad,
  type Actividad,
} from "../actividades/calendario";
import { AgentesService } from "../agentes/agentes.service";
import type { FichaAgenteDto } from "../agentes/dto/ficha-agente.dto";
import { UNIDADES } from "../libro/interpretacion/unidades";
import { normalizarTip } from "../libro/interpretacion/tip";
import { claveMismoNombre, mismoNombre } from "../libro/interpretacion/tips-dudosos";
import { PrismaService } from "../prisma/prisma.service";
import type {
  AltaAgenteManualDto,
  OpcionesDeAltaDto,
  SesionDeAltaDto,
} from "./dto/alta-agente-manual.dto";
import type { CampoDeAlta, ConflictoDeAltaDto, ErrorDeAltaDto } from "./dto/errores-de-alta.dto";

/** Letra + 5 dígitos + letra, ya normalizado. */
const FORMATO_TIP = /^[A-Z]\d{5}[A-Z]$/;

/**
 * Alta de un Agente manual: el Agente y sus Sesiones manuales, en una sola transacción. La
 * Actividad no se crea: aparece porque el Agente tiene Sesiones en ella.
 */
@Injectable()
export class AgentesManualesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly agentes: AgentesService,
  ) {}

  /** Empleos que ya existen entre los Agentes, sin repetir, sin vacíos y en orden. */
  async empleos(): Promise<string[]> {
    const agentes = await this.prisma.agente.findMany({
      where: { empleo: { not: "" } },
      distinct: ["empleo"],
      select: { empleo: true },
      orderBy: { empleo: "asc" },
    });
    return agentes.map((a) => a.empleo);
  }

  async opciones(hoy: string = fechaDeHoy()): Promise<OpcionesDeAltaDto> {
    const masAntigua = await this.prisma.sesion.findFirst({
      orderBy: [{ actividadAnio: "asc" }, { actividadNumero: "asc" }],
      select: { actividadAnio: true, actividadNumero: true },
    });
    const enCurso = actividadDeFecha(hoy);
    const actividades = actividadesElegibles(
      hoy,
      masAntigua
        ? { anio: masAntigua.actividadAnio, numero: masAntigua.actividadNumero === 1 ? 1 : 2 }
        : null,
    );
    return {
      actividades: actividades.map((a) => ({
        ...ActividadDto.from(a),
        enCurso: enCurso?.anio === a.anio && enCurso.numero === a.numero,
      })),
      unidades: UNIDADES.map(({ codigo, nombre, burocratica }) => ({
        codigo,
        nombre,
        burocratica,
      })),
    };
  }

  async crear(datos: AltaAgenteManualDto, hoy: string = fechaDeHoy()): Promise<FichaAgenteDto> {
    const tip = normalizarTip(datos.tip);
    if (!FORMATO_TIP.test(tip)) {
      throw errorDeAlta(
        "tip",
        "El TIP tiene que ser una letra, 5 dígitos y una letra (por ejemplo, Z58871S)",
      );
    }
    const actividad: Actividad = { anio: datos.actividad.anio, numero: datos.actividad.numero };
    if (periodoDeActividad(actividad).desde > hoy) {
      throw errorDeAlta("actividad", `La ${nombreDeActividad(actividad)} todavía no ha empezado`);
    }
    comprobarSesiones(datos.sesiones, actividad, hoy);

    await this.comprobarQueNoExiste(tip);
    await this.comprobarBorradoYEquivalencia(tip);
    // Mismo nombre con otro TIP: no se crea hasta que la persona confirme que es otra persona.
    const mismoNombre = await this.mismoNombreSinRevisar(tip, datos);
    const [otro] = mismoNombre;
    if (otro && !datos.esOtraPersona) {
      const conflicto: ConflictoDeAltaDto = {
        statusCode: 409,
        motivo: "MISMO_NOMBRE",
        message: `Ya hay un Agente llamado ${otro.apellidos}, ${otro.nombre} con el TIP ${otro.tip}. ¿Es otra persona?`,
        agente: { tip: otro.tip, apellidos: otro.apellidos, nombre: otro.nombre },
      };
      throw new ConflictException(conflicto);
    }

    const unidad = UNIDADES.find((u) => u.codigo === datos.unidad);
    try {
      await this.crearEnTransaccion(tip, datos, actividad, unidad, mismoNombre);
    } catch (error) {
      // Otra alta con el mismo TIP se ha guardado entre la comprobación y la transacción.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        await this.comprobarQueNoExiste(tip);
      }
      throw error;
    }
    return this.agentes.ficha(tip);
  }

  private async comprobarQueNoExiste(tip: string): Promise<void> {
    const existente = await this.prisma.agente.findUnique({ where: { tip } });
    if (!existente) return;
    const conflicto: ConflictoDeAltaDto = {
      statusCode: 409,
      motivo: "AGENTE_EXISTE",
      message: `Ya existe: ${existente.apellidos}, ${existente.nombre}`,
      agente: { tip, apellidos: existente.apellidos, nombre: existente.nombre },
    };
    throw new ConflictException(conflicto);
  }

  private async crearEnTransaccion(
    tip: string,
    datos: AltaAgenteManualDto,
    actividad: Actividad,
    unidad: (typeof UNIDADES)[number] | undefined,
    mismoNombre: { tip: string; apellidos: string; nombre: string }[],
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Sin ningún Excel importado, la Unidad aún no está guardada.
      if (unidad) {
        await tx.unidad.upsert({
          where: { codigo: unidad.codigo },
          create: { codigo: unidad.codigo, nombre: unidad.nombre, burocratica: unidad.burocratica },
          update: {},
        });
      }
      await tx.agente.create({
        data: {
          tip,
          apellidos: datos.apellidos,
          nombre: datos.nombre,
          empleo: datos.empleo ?? "",
          sesiones: {
            create: datos.sesiones.map((s) => ({
              fecha: s.fecha,
              practica: s.practica,
              unidadCodigo: datos.unidad,
              actividadAnio: actividad.anio,
              actividadNumero: actividad.numero,
              origen: "MANUAL",
            })),
          },
        },
      });
      // Confirmado que es otra persona: el TIP dudoso queda revisado, como si se hubiera
      // decidido «distintos» en una importación, para que la siguiente no lo pregunte.
      for (const otro of mismoNombre) {
        const clave = claveMismoNombre(otro.tip, tip);
        const datosRevisado = {
          tipo: "MISMO_NOMBRE",
          decision: "DISTINTOS",
          tipA: otro.tip,
          nombreA: `${otro.apellidos} ${otro.nombre}`.trim(),
          tipB: tip,
          nombreB: `${datos.apellidos} ${datos.nombre}`.trim(),
        };
        await tx.tipDudosoRevisado.upsert({
          where: { clave },
          create: { clave, ...datosRevisado },
          update: datosRevisado,
        });
      }
    });
  }

  /** Otros Agentes con el mismo nombre y otro TIP, sin un TIP dudoso ya revisado entre ambos. */
  private async mismoNombreSinRevisar(
    tip: string,
    nuevo: { apellidos: string; nombre: string },
  ): Promise<{ tip: string; apellidos: string; nombre: string }[]> {
    const [agentes, revisados] = await Promise.all([
      this.prisma.agente.findMany({
        where: { tip: { not: tip } },
        select: { tip: true, apellidos: true, nombre: true },
        orderBy: { tip: "asc" },
      }),
      this.prisma.tipDudosoRevisado.findMany({ select: { clave: true } }),
    ]);
    const yaRevisados = new Set(revisados.map((r) => r.clave));
    return agentes.filter(
      (a) => mismoNombre(a, nuevo) && !yaRevisados.has(claveMismoNombre(a.tip, tip)),
    );
  }

  /** El TIP no puede ser de un Agente borrado ni el erróneo de una Equivalencia de TIP. */
  private async comprobarBorradoYEquivalencia(tip: string): Promise<void> {
    const borrado = await this.prisma.agenteBorrado.findUnique({ where: { tip } });
    if (borrado) {
      const conflicto: ConflictoDeAltaDto = {
        statusCode: 409,
        motivo: "AGENTE_BORRADO",
        message: `Ese TIP es de un Agente borrado: ${borrado.apellidos}, ${borrado.nombre}`,
        agente: { tip, apellidos: borrado.apellidos, nombre: borrado.nombre },
      };
      throw new ConflictException(conflicto);
    }

    const equivalencia = await this.prisma.equivalenciaTip.findUnique({
      where: { tipErroneo: tip },
    });
    if (equivalencia) {
      const { tipCorrecto } = equivalencia;
      const correcto =
        (await this.prisma.agente.findUnique({ where: { tip: tipCorrecto } })) ??
        (await this.prisma.agenteBorrado.findUnique({ where: { tip: tipCorrecto } }));
      const conflicto: ConflictoDeAltaDto = {
        statusCode: 409,
        motivo: "TIP_ERRONEO",
        message: `Ese TIP es el erróneo de ${tipCorrecto}`,
        agente: {
          tip: tipCorrecto,
          apellidos: correcto?.apellidos ?? "",
          nombre: correcto?.nombre ?? "",
        },
        tipCorrecto,
      };
      throw new ConflictException(conflicto);
    }
  }
}

/** Sin Prácticas repetidas, y cada fecha existe, no es futura y cae en la Actividad elegida. */
function comprobarSesiones(sesiones: SesionDeAltaDto[], actividad: Actividad, hoy: string) {
  const practicas = new Set(sesiones.map((s) => s.practica));
  if (practicas.size !== sesiones.length) {
    throw errorDeAlta("sesiones", "Cada Práctica solo se puede marcar una vez");
  }
  for (const { practica, fecha } of sesiones) {
    const dia = new Date(`${fecha}T00:00:00Z`);
    if (Number.isNaN(dia.getTime()) || dia.toISOString().slice(0, 10) !== fecha) {
      throw errorDeAlta(practica, `La fecha ${fecha} no existe`);
    }
    if (fecha > hoy) {
      throw errorDeAlta(
        practica,
        `La fecha ${fechaCorta(fecha)} es futura: una Sesión es una asistencia ya hecha`,
      );
    }
    const suya = actividadDeFecha(fecha);
    if (!suya) {
      throw errorDeAlta(
        practica,
        `La fecha ${fechaCorta(fecha)} no está en ninguna Actividad: en julio y agosto no hay Actividad`,
      );
    }
    if (suya.anio !== actividad.anio || suya.numero !== actividad.numero) {
      const { desde, hasta } = periodoDeActividad(actividad);
      throw errorDeAlta(
        practica,
        `La fecha ${fechaCorta(fecha)} no está en la ${nombreDeActividad(actividad)} (del ${fechaCorta(desde)} al ${fechaCorta(hasta)})`,
      );
    }
  }
}

function errorDeAlta(campo: CampoDeAlta, message: string): BadRequestException {
  const cuerpo: ErrorDeAltaDto = { statusCode: 400, message, campo };
  return new BadRequestException(cuerpo);
}

/** Hoy en el equipo, como `AAAA-MM-DD`. */
function fechaDeHoy(): string {
  const ahora = new Date();
  const dosCifras = (n: number) => String(n).padStart(2, "0");
  return `${ahora.getFullYear()}-${dosCifras(ahora.getMonth() + 1)}-${dosCifras(ahora.getDate())}`;
}

/** `2026-08-10` → `10/08/2026`. */
function fechaCorta(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}`;
}
