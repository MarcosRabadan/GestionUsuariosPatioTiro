import type { CambiosImportacionDto, IgnoradasImportacionDto } from "@patio-tiro/api-types";
import { useId } from "react";
import { fechaCorta, nombreDePractica } from "../utils/formato";

/**
 * Qué pasa con las Sesiones guardadas si se confirma: las que se añaden, las que desaparecen y
 * las que se mantienen. Las que desaparecen se pueden desplegar, que son las que importan.
 * También cuántas filas del Excel se ignoran por una corrección a mano, para que no parezca que
 * faltan datos.
 */
export function CambiosImportacion({
  cambios,
  ignoradas,
}: {
  cambios: CambiosImportacionDto;
  ignoradas: IgnoradasImportacionDto;
}) {
  const id = useId();
  const { anadidas, desaparecen, seMantienen, sesionesQueDesaparecen } = cambios;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <h3 id={id} className="font-medium">
        Cambios respecto a lo guardado
      </h3>
      <p>
        Sesiones: <strong>{anadidas}</strong> se añaden,{" "}
        <strong className={desaparecen > 0 ? "text-danger" : undefined}>{desaparecen}</strong>{" "}
        desaparecen y <strong>{seMantienen}</strong> se mantienen.
      </p>
      {ignoradas.agentesBorrados > 0 && (
        <p className="text-muted">
          {ignoradas.agentesBorrados === 1
            ? "1 fila del Excel se ignora por ser de un Agente borrado."
            : `${ignoradas.agentesBorrados} filas del Excel se ignoran por ser de Agentes borrados.`}
        </p>
      )}
      {ignoradas.sesionesEliminadas > 0 && (
        <p className="text-muted">
          {ignoradas.sesionesEliminadas === 1
            ? "1 fila del Excel se ignora por ser una Sesión eliminada."
            : `${ignoradas.sesionesEliminadas} filas del Excel se ignoran por ser Sesiones eliminadas.`}
        </p>
      )}
      {sesionesQueDesaparecen.length > 0 && (
        <details className="rounded-control border border-border bg-background">
          <summary className="cursor-pointer px-3 py-2">
            Ver las {desaparecen === 1 ? "Sesión que desaparece" : "Sesiones que desaparecen"}
          </summary>
          <ul className="flex max-h-64 flex-col divide-y divide-border overflow-y-auto border-t border-border">
            {sesionesQueDesaparecen.map((s) => (
              <li key={`${s.tip}-${s.fecha}-${s.practica}`} className="px-3 py-2">
                <span className="font-medium">
                  {s.apellidos}, {s.nombre}
                </span>
                <span className="text-muted">
                  {" "}
                  · {fechaCorta(s.fecha)} · {nombreDePractica(s.practica)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-xs text-muted">
        Calculado con las Equivalencias de TIP guardadas; las decisiones sobre TIP dudosos de esta
        importación no se reflejan aquí.
      </p>
    </section>
  );
}
