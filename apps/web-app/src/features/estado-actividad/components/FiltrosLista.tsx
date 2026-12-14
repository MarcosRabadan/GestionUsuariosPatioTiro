import type { UnidadDto } from "@patio-tiro/api-types";
import { Input, Label } from "@patio-tiro/ui";
import type { Filtros } from "../hooks/use-filtros";

interface FiltrosListaProps {
  filtros: Filtros;
  unidades: UnidadDto[];
  onCambiar: (cambios: Partial<Filtros>) => void;
}

/** Filtro por Unidad, «Solo Pendientes» y buscador. Se combinan entre ellos. */
export function FiltrosLista({ filtros, unidades, onCambiar }: FiltrosListaProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex flex-1 flex-col gap-1">
        <Label htmlFor="buscar">Buscar</Label>
        <Input
          id="buscar"
          type="search"
          placeholder="Apellidos, nombre o TIP"
          value={filtros.buscar}
          onChange={(e) => onCambiar({ buscar: e.target.value })}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="unidad">Unidad</Label>
        <select
          id="unidad"
          value={filtros.unidad}
          onChange={(e) => onCambiar({ unidad: e.target.value })}
          className="h-10 rounded-control border border-border bg-background px-3 text-sm"
        >
          <option value="">Todas</option>
          {unidades.map((u) => (
            <option key={u.codigo} value={u.codigo}>
              {u.nombre}
            </option>
          ))}
        </select>
      </div>
      <label className="flex h-10 items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={filtros.soloPendientes}
          onChange={(e) => onCambiar({ soloPendientes: e.target.checked })}
          className="size-4 accent-primary"
        />
        Solo Pendientes
      </label>
    </div>
  );
}
