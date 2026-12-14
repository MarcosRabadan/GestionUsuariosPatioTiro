import {
  agentesFichaOptions,
  type SesionDeFichaDto,
  type SesionesDeActividadDto,
} from "@patio-tiro/api-types";
import { Button } from "@patio-tiro/ui";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { fechaCorta, nombreDePractica } from "../utils/formato";
import { BorrarAgente } from "./BorrarAgente";
import { ConvocadoAExtensible } from "./ConvocadoAExtensible";
import { EliminarSesion } from "./EliminarSesion";
import { FormularioSesion } from "./FormularioSesion";
import { SesionesEliminadas } from "./SesionesEliminadas";
import { BajasDelAgente } from "./BajasDelAgente";
import { DatosEditados } from "./DatosEditados";
import { EditarDatos } from "./EditarDatos";

/** Lo que se está corrigiendo: sus datos, o añadir una Sesión, o modificar o eliminar una. */
type Correccion =
  | { tipo: "datos" }
  | { tipo: "anadir" }
  | { tipo: "modificar"; sesion: SesionDeFichaDto }
  | { tipo: "eliminar"; sesion: SesionDeFichaDto };

/**
 * Datos del Agente, su Unidad actual y todas sus Sesiones por Actividad. Desde aquí se corrigen
 * sus datos («Editar datos») y sus Sesiones: añadir, modificar, eliminar y recuperar.
 */
export function FichaAgente({ tip }: { tip: string }) {
  const ficha = useQuery(agentesFichaOptions({ path: { tip } }));
  const [correccion, setCorreccion] = useState<Correccion | null>(null);

  if (ficha.isLoading) return <p className="text-sm text-muted">Cargando…</p>;
  if (ficha.isError || !ficha.data) {
    return (
      <p className="text-sm text-danger">Agente no encontrado: no hay nadie con el TIP {tip}.</p>
    );
  }

  const agente = ficha.data;
  const cerrar = () => setCorreccion(null);
  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <h1 className="text-xl font-semibold">
          {agente.apellidos}, {agente.nombre}
        </h1>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted">TIP</dt>
          <dd>{agente.tip}</dd>
          <dt className="text-muted">Empleo</dt>
          <dd>{agente.empleo}</dd>
          <dt className="text-muted">Unidad actual</dt>
          <dd>{agente.unidad?.nombre ?? "—"}</dd>
        </dl>
        <p className="text-xs text-muted">
          ¿El TIP está mal?{" "}
          <Link to="/equivalencias" className="text-primary underline">
            Crea una Equivalencia de TIP
          </Link>
        </p>
        <DatosEditados tip={agente.tip} datos={agente.datosEditados} />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setCorreccion({ tipo: "datos" })}>
            Editar datos
          </Button>
          <Button variant="secondary" onClick={() => setCorreccion({ tipo: "anadir" })}>
            Añadir Sesión
          </Button>
          <BorrarAgente agente={agente} />
        </div>
      </header>
      <ConvocadoAExtensible fechas={agente.convocadoAExtensible} />
      {agente.actividades.length === 0 ? (
        <p className="text-sm text-muted">No tiene Sesiones.</p>
      ) : (
        agente.actividades.map((grupo) => (
          <SesionesDeActividad
            key={`${grupo.actividad.anio}-${grupo.actividad.numero}`}
            grupo={grupo}
            onModificar={(sesion) => setCorreccion({ tipo: "modificar", sesion })}
            onEliminar={(sesion) => setCorreccion({ tipo: "eliminar", sesion })}
          />
        ))
      )}
      <SesionesEliminadas tip={agente.tip} sesiones={agente.sesionesEliminadas} />
      <BajasDelAgente tip={agente.tip} />

      {correccion?.tipo === "datos" && <EditarDatos agente={agente} onClose={cerrar} />}
      {correccion?.tipo === "anadir" && (
        <FormularioSesion
          tip={agente.tip}
          unidadPorDefecto={agente.unidad?.codigo}
          onClose={cerrar}
        />
      )}
      {correccion?.tipo === "modificar" && (
        <FormularioSesion tip={agente.tip} sesion={correccion.sesion} onClose={cerrar} />
      )}
      {correccion?.tipo === "eliminar" && (
        <EliminarSesion tip={agente.tip} sesion={correccion.sesion} onClose={cerrar} />
      )}
    </article>
  );
}

function SesionesDeActividad({
  grupo,
  onModificar,
  onEliminar,
}: {
  grupo: SesionesDeActividadDto;
  onModificar: (sesion: SesionDeFichaDto) => void;
  onEliminar: (sesion: SesionDeFichaDto) => void;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="font-semibold text-primary">
        {grupo.actividad.nombre}
      </h2>
      <div className="overflow-x-auto rounded-card border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-xs text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">Fecha</th>
              <th className="px-4 py-2 font-medium">Práctica</th>
              <th className="px-4 py-2 font-medium">Unidad</th>
              <th className="px-4 py-2 font-medium">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {grupo.sesiones.map((sesion) => {
              const descripcion = `${nombreDePractica(sesion.practica)} del ${fechaCorta(sesion.fecha)}`;
              return (
                <tr key={sesion.id}>
                  <td className="px-4 py-2">{fechaCorta(sesion.fecha)}</td>
                  <td className="px-4 py-2">
                    {nombreDePractica(sesion.practica)}
                    {sesion.origen === "MANUAL" && (
                      <span className="ml-2 rounded-control border border-accent px-1.5 py-0.5 text-xs text-foreground">
                        manual
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">{sesion.unidad.nombre}</td>
                  <td className="px-4 py-2">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        className="h-8 px-2"
                        aria-label={`Modificar la Sesión de ${descripcion}`}
                        onClick={() => onModificar(sesion)}
                      >
                        Modificar
                      </Button>
                      <Button
                        variant="ghost"
                        className="h-8 px-2 text-danger"
                        aria-label={`Eliminar la Sesión de ${descripcion}`}
                        onClick={() => onEliminar(sesion)}
                      >
                        Eliminar
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
