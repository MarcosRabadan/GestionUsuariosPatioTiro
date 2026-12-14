import {
  unidadesCorregirMutation,
  unidadesListarOptions,
  unidadesVolverAlExcelMutation,
  type CifraDeUnidad,
  type CifraDto,
  type UnidadConCifrasDto,
} from "@patio-tiro/api-types";
import { Button, cn, Input } from "@patio-tiro/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useState, type FormEvent } from "react";

const NOMBRE_DE_CIFRA: Record<CifraDeUnidad, string> = {
  catalogo: "Catálogo",
  presentes: "Presentes",
};

/**
 * Tabla de Unidades con su código, su Catálogo y sus Presentes, que se corrigen en línea. Un
 * valor corregido lleva la marca «editado» y manda sobre el Excel hasta que se vuelve a él.
 */
export function CifrasDeUnidades() {
  const id = useId();
  const lista = useQuery(unidadesListarOptions());

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="font-semibold text-primary">
        Catálogo y Presentes
      </h2>
      <p className="text-sm text-muted">
        Salen de la tabla de Unidades del Cuadrante. Un valor corregido aquí manda sobre el Excel:
        las importaciones siguientes no lo cambian.
      </p>
      {lista.isLoading ? (
        <p className="text-sm text-muted">Cargando…</p>
      ) : lista.isError ? (
        <p className="text-sm text-danger">No se han podido cargar las Unidades.</p>
      ) : !lista.data?.length ? (
        <p className="text-sm text-muted">Todavía no hay Unidades: importa un Excel.</p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-border">
          {/* Columnas de ancho fijo: al cambiar un número no se mueve nada bajo el cursor. */}
          <table className="w-full min-w-[56rem] table-fixed text-left text-sm">
            <colgroup>
              <col className="w-44" />
              <col className="w-28" />
              <col />
              <col />
            </colgroup>
            <thead className="bg-surface text-xs text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Unidad</th>
                <th className="px-4 py-2 font-medium">Código</th>
                <th className="px-4 py-2 font-medium">Catálogo</th>
                <th className="px-4 py-2 font-medium">Presentes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {lista.data.map((unidad: UnidadConCifrasDto) => (
                <tr key={unidad.codigo}>
                  <th scope="row" className="px-4 py-2 font-medium">
                    {unidad.nombre}
                  </th>
                  <td className="px-4 py-2">{unidad.codigoCuadrante ?? "—"}</td>
                  <td className="px-4 py-2">
                    <CeldaDeCifra unidad={unidad} cifra="catalogo" />
                  </td>
                  <td className="px-4 py-2">
                    <CeldaDeCifra unidad={unidad} cifra="presentes" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function CeldaDeCifra({ unidad, cifra }: { unidad: UnidadConCifrasDto; cifra: CifraDeUnidad }) {
  const valor: CifraDto = unidad[cifra];
  const nombre = NOMBRE_DE_CIFRA[cifra];
  const articulo = cifra === "catalogo" ? "el" : "los";
  const queryClient = useQueryClient();
  const alTerminar = { onSuccess: () => queryClient.invalidateQueries() };
  const correccion = useMutation({ ...unidadesCorregirMutation(), ...alTerminar });
  const vuelta = useMutation({ ...unidadesVolverAlExcelMutation(), ...alTerminar });

  const [texto, setTexto] = useState(textoDe(valor.vale));
  useEffect(() => setTexto(textoDe(valor.vale)), [valor.vale]);

  const numero = /^\d+$/.test(texto.trim()) ? Number(texto.trim()) : null;
  const cambiado = numero !== null && numero !== valor.vale;
  const ocupado = correccion.isPending || vuelta.isPending;

  function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (!cambiado) return;
    correccion.mutate({ path: { codigo: unidad.codigo }, body: { [cifra]: numero } });
  }

  return (
    <form onSubmit={guardar} className="flex flex-wrap items-center gap-2">
      {/* El input y el hueco de Guardar no cambian de sitio aunque aparezca el botón. */}
      <div className="flex shrink-0 items-center gap-2">
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          aria-label={`${nombre} de ${unidad.nombre}`}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setTexto(textoDe(valor.vale))}
          className="h-9 w-24"
        />
        <Button
          type="submit"
          disabled={!cambiado || ocupado}
          aria-hidden={!cambiado || undefined}
          tabIndex={cambiado ? undefined : -1}
          aria-label={`Guardar ${articulo} ${nombre} de ${unidad.nombre}`}
          className={cn("h-9 w-24", !cambiado && "invisible")}
        >
          Guardar
        </Button>
      </div>
      {valor.editado && (
        <>
          <span className="rounded-control bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
            editado
          </span>
          <span className="text-xs text-muted">Excel: {textoDe(valor.excel) || "—"}</span>
          <Button
            variant="ghost"
            disabled={ocupado}
            aria-label={`Volver al valor del Excel en ${articulo} ${nombre} de ${unidad.nombre}`}
            onClick={() => vuelta.mutate({ path: { codigo: unidad.codigo, cifra } })}
            className="h-9 px-2 text-xs"
          >
            Volver al valor del Excel
          </Button>
        </>
      )}
      {(correccion.isError || vuelta.isError) && (
        <span className="text-xs text-danger">No se ha podido guardar.</span>
      )}
    </form>
  );
}

function textoDe(valor: number | null): string {
  return valor === null ? "" : String(valor);
}
