import type { DecisionTipDudosoDto, IdentidadTipDto, TipDudosoDto } from "@patio-tiro/api-types";
import { useId } from "react";

export type Decisiones = Record<string, DecisionTipDudosoDto>;

/**
 * Casos en los que dos TIP podrían ser el mismo Agente. La persona decide cada uno antes de
 * confirmar: nada se fusiona por su cuenta.
 */
export function TipsDudosos({
  casos,
  decisiones,
  onDecidir,
}: {
  casos: TipDudosoDto[];
  decisiones: Decisiones;
  onDecidir: (decision: DecisionTipDudosoDto) => void;
}) {
  const id = useId();
  if (casos.length === 0) return null;
  const pendientes = casos.filter((c) => !decisiones[c.id]).length;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className="font-medium">
        {casos.length === 1 ? "1 TIP dudoso" : `${casos.length} TIP dudosos`}
      </h3>
      <p className="text-muted">
        Decide cada caso antes de confirmar. Las fusiones se guardan como Equivalencias de TIP y se
        aplican solas en las importaciones siguientes.
        {pendientes > 0 && ` Faltan ${pendientes} por decidir.`}
      </p>
      <ul className="flex flex-col gap-2">
        {casos.map((caso) => (
          <li key={caso.id}>
            <CasoDudoso caso={caso} decision={decisiones[caso.id]} onDecidir={onDecidir} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function CasoDudoso({
  caso,
  decision,
  onDecidir,
}: {
  caso: TipDudosoDto;
  decision: DecisionTipDudosoDto | undefined;
  onDecidir: (decision: DecisionTipDudosoDto) => void;
}) {
  const [a, b] = caso.identidades as [IdentidadTipDto, IdentidadTipDto];
  const elegida = decision ? `${decision.decision}:${decision.tipCorrecto ?? ""}` : undefined;

  const opciones: { valor: string; etiqueta: string; decision: DecisionTipDudosoDto }[] =
    caso.tipo === "MISMO_NOMBRE"
      ? [
          ...[a, b].map((correcta) => ({
            valor: `FUSIONAR:${correcta.tip}`,
            etiqueta: `Es el mismo Agente; el TIP correcto es ${correcta.tip}`,
            decision: {
              caso: caso.id,
              decision: "FUSIONAR" as const,
              tipCorrecto: correcta.tip,
            },
          })),
          {
            valor: "DISTINTOS:",
            etiqueta: "Son Agentes distintos",
            decision: { caso: caso.id, decision: "DISTINTOS" },
          },
        ]
      : [
          {
            valor: "MISMO_AGENTE:",
            etiqueta: "Es el mismo Agente con el nombre mal escrito",
            decision: { caso: caso.id, decision: "MISMO_AGENTE" },
          },
          {
            valor: "DISTINTOS:",
            etiqueta: "Son Agentes distintos: hay que corregir el TIP en el Excel",
            decision: { caso: caso.id, decision: "DISTINTOS" },
          },
        ];

  const titulo =
    caso.tipo === "MISMO_NOMBRE"
      ? `${nombreCompleto(a)}: el mismo nombre con los TIP ${a.tip} y ${b.tip}`
      : `TIP ${a.tip} con dos nombres`;

  return (
    <fieldset className="flex flex-col gap-2 rounded-control border border-accent bg-background p-3">
      <legend className="px-1 font-medium">{titulo}</legend>
      <ul className="text-muted">
        {[a, b].map((identidad, i) => (
          <li key={i}>
            <span className="font-medium text-foreground">{identidad.tip}</span>{" "}
            {nombreCompleto(identidad)} · {procedencia(identidad)}
          </li>
        ))}
      </ul>
      {opciones.map((opcion) => (
        <label key={opcion.valor} className="flex items-center gap-2">
          <input
            type="radio"
            name={caso.id}
            value={opcion.valor}
            checked={elegida === opcion.valor}
            onChange={() => onDecidir(opcion.decision)}
          />
          {opcion.etiqueta}
        </label>
      ))}
    </fieldset>
  );
}

function nombreCompleto({ apellidos, nombre }: IdentidadTipDto): string {
  return [apellidos, nombre].filter(Boolean).join(", ") || "(sin nombre)";
}

function procedencia({ sesiones, guardado }: IdentidadTipDto): string {
  const enExcel =
    sesiones === 0 ? "no está en este Excel" : sesiones === 1 ? "1 Sesión" : `${sesiones} Sesiones`;
  return guardado ? `${enExcel}, ya guardado` : enExcel;
}
