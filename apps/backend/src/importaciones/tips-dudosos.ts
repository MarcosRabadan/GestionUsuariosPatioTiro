import { BadRequestException } from "@nestjs/common";
import { resolverTip, type CasoDudoso } from "../libro/interpretacion/tips-dudosos";
import type { DecisionTipDudosoDto } from "./dto/importacion.dto";

/** Lo que hay que guardar al confirmar, según las decisiones de la persona. */
export interface DecisionesResueltas {
  /** TIP erróneo → TIP correcto, ya resueltas en cadena. */
  fusiones: Map<string, string>;
  /** Casos resueltos sin fusionar, para no volver a preguntarlos. */
  revisados: { caso: CasoDudoso; decision: "DISTINTOS" | "MISMO_AGENTE" }[];
}

/**
 * Comprueba las decisiones contra los casos dudosos de la importación pendiente. Ningún caso se
 * fusiona sin una decisión FUSIONAR explícita; un caso sin decisión no se recuerda.
 */
export function resolverDecisiones(
  casos: CasoDudoso[],
  decisiones: DecisionTipDudosoDto[],
): DecisionesResueltas {
  const porClave = new Map(casos.map((c) => [c.clave, c]));
  const decididos = new Set<string>();
  const directas = new Map<string, string>();
  const revisados: DecisionesResueltas["revisados"] = [];

  for (const { caso: clave, decision, tipCorrecto } of decisiones) {
    const caso = porClave.get(clave);
    if (!caso) throw new BadRequestException(`No hay ningún TIP dudoso «${clave}»`);
    if (decididos.has(clave))
      throw new BadRequestException(`El caso «${clave}» se decide dos veces`);
    decididos.add(clave);

    if (decision === "FUSIONAR") {
      if (caso.tipo !== "MISMO_NOMBRE") {
        throw new BadRequestException("Solo se fusionan dos TIP distintos");
      }
      const tips = caso.identidades.map((i) => i.tip);
      if (!tipCorrecto || !tips.includes(tipCorrecto)) {
        throw new BadRequestException(`El TIP correcto tiene que ser ${tips.join(" o ")}`);
      }
      const erroneo = tips.find((t) => t !== tipCorrecto)!;
      const previo = directas.get(erroneo);
      if (previo && previo !== tipCorrecto) {
        throw new BadRequestException(`El TIP ${erroneo} se fusiona con dos TIP distintos`);
      }
      directas.set(erroneo, tipCorrecto);
    } else if (decision === "MISMO_AGENTE") {
      if (caso.tipo !== "MISMO_TIP") {
        throw new BadRequestException("Con dos TIP distintos, se fusionan o son distintos");
      }
      revisados.push({ caso, decision });
    } else {
      revisados.push({ caso, decision });
    }
  }

  const fusiones = new Map<string, string>();
  for (const erroneo of directas.keys()) {
    const correcto = resolverTip(erroneo, directas);
    if (directas.has(correcto)) {
      throw new BadRequestException(`Las fusiones de ${erroneo} forman un ciclo`);
    }
    fusiones.set(erroneo, correcto);
  }
  return { fusiones, revisados };
}
