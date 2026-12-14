import type { Practica } from "@patio-tiro/api-types";
import { cn } from "@patio-tiro/ui";

/** La pestaña elegida: todos los Agentes o solo los que han hecho una Práctica. */
export type Pestana = Practica | null;

const PESTANAS: { practica: Pestana; etiqueta: string }[] = [
  { practica: null, etiqueta: "Todos" },
  { practica: "TIRO", etiqueta: "Tiro" },
  { practica: "PATIO", etiqueta: "Patio" },
  { practica: "EXTENSIBLE", etiqueta: "Extensible" },
];

interface PestanasPracticaProps {
  elegida: Pestana;
  onElegir: (pestana: Pestana) => void;
}

/** Pestañas de la lista de la Actividad: «Todos», y quienes han hecho tiro, patio o extensible. */
export function PestanasPractica({ elegida, onElegir }: PestanasPracticaProps) {
  return (
    <div role="tablist" aria-label="Práctica hecha" className="flex border-b border-border">
      {PESTANAS.map(({ practica, etiqueta }) => {
        const activa = practica === elegida;
        return (
          <button
            key={etiqueta}
            type="button"
            role="tab"
            aria-selected={activa}
            onClick={() => onElegir(practica)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-sm font-semibold",
              activa
                ? "border-primary text-primary"
                : "border-transparent text-muted hover:text-foreground",
            )}
          >
            {etiqueta}
          </button>
        );
      })}
    </div>
  );
}

/** Aviso de la lista vacía en una pestaña de Práctica. */
export function textoDeNadieHaHecho(practica: Practica): string {
  const nombre = { TIRO: "tiro", PATIO: "patio", EXTENSIBLE: "Extensible" }[practica];
  return `Nadie ha hecho ${nombre} en esta Actividad.`;
}
