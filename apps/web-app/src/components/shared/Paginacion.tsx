import { Button } from "@patio-tiro/ui";

interface PaginacionProps {
  /** Página que se ve, desde 1 (la que devuelve el backend). */
  pagina: number;
  porPagina: number;
  /** Elementos de la lista entera, en todas las páginas. */
  total: number;
  onCambiar: (pagina: number) => void;
  deshabilitada?: boolean;
}

/** «1–20 de 132» con los botones de Anterior y Siguiente. No se pinta si la lista está vacía. */
export function Paginacion({
  pagina,
  porPagina,
  total,
  onCambiar,
  deshabilitada = false,
}: PaginacionProps) {
  if (total === 0) return null;
  const desde = (pagina - 1) * porPagina + 1;
  const hasta = Math.min(pagina * porPagina, total);
  return (
    <nav aria-label="Paginación" className="flex items-center justify-between gap-3 text-sm">
      <p aria-live="polite">
        {desde}–{hasta} de {total}
      </p>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          className="h-9"
          disabled={deshabilitada || pagina <= 1}
          onClick={() => onCambiar(pagina - 1)}
        >
          Anterior
        </Button>
        <Button
          variant="secondary"
          className="h-9"
          disabled={deshabilitada || hasta >= total}
          onClick={() => onCambiar(pagina + 1)}
        >
          Siguiente
        </Button>
      </div>
    </nav>
  );
}
