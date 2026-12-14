import { useId } from "react";

/**
 * Fechas en las que el Agente está Convocado a Extensible según el último Excel (Anexo de
 * Extensible). No es una Sesión hecha. Si no está convocado, no se enseña.
 */
export function ConvocadoAExtensible({ fechas }: { fechas: string[] }) {
  const id = useId();
  if (fechas.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="font-semibold text-primary">
        Extensible
      </h2>
      <ul className="flex flex-wrap gap-2">
        {fechas.map((fecha) => (
          <li
            key={fecha}
            className="rounded-control border border-primary px-2 py-0.5 text-xs text-foreground"
          >
            {textoDeConvocado(fecha)}
          </li>
        ))}
      </ul>
    </section>
  );
}

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/**
 * `2027-01-15` → «Convocado a Extensible el 15/01»; `2026-12` (el Anexo no dice el día) →
 * «Convocado a Extensible en diciembre».
 */
function textoDeConvocado(fecha: string): string {
  const [, mes, dia] = fecha.split("-");
  if (!dia) return `Convocado a Extensible en ${MESES[Number(mes) - 1]}`;
  return `Convocado a Extensible el ${dia}/${mes}`;
}
