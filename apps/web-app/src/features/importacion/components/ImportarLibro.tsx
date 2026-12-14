import {
  importacionesCancelarMutation,
  importacionesConfirmarMutation,
  importacionesSubirMutation,
  type ImportacionPendienteDto,
} from "@patio-tiro/api-types";
import { Button, Card } from "@patio-tiro/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { mesYAnio } from "../utils/formato";
import { mensajeDeError } from "../utils/mensaje-de-error";
import { AvisosImportacion } from "./AvisosImportacion";
import { CambiosImportacion } from "./CambiosImportacion";
import { TipsDudosos, type Decisiones } from "./TipsDudosos";

/**
 * Sube el Excel del mes, enseña lo que se ha leído y lo que cambia respecto a lo guardado, y pide
 * confirmación antes de guardarlo. Cancelar la descarta sin cambiar nada.
 */
export function ImportarLibro() {
  const queryClient = useQueryClient();
  const subida = useMutation(importacionesSubirMutation());
  const confirmacion = useMutation({
    ...importacionesConfirmarMutation(),
    onSuccess: () => queryClient.invalidateQueries(),
  });
  const cancelacion = useMutation({
    ...importacionesCancelarMutation(),
    onSuccess: () => subida.reset(),
  });
  const pendiente = confirmacion.isSuccess ? null : subida.data;
  const [decisiones, setDecisiones] = useState<Decisiones>({});
  const faltanDecisiones = pendiente?.tipsDudosos.some((caso) => !decisiones[caso.id]) ?? false;
  const ocupado = confirmacion.isPending || cancelacion.isPending;
  const selector = useRef<HTMLInputElement>(null);
  const hayAlgoQueMostrar =
    subida.isPending ||
    subida.isError ||
    Boolean(pendiente) ||
    cancelacion.isSuccess ||
    Boolean(confirmacion.data);

  function subir(fichero: File | undefined) {
    if (!fichero) return;
    confirmacion.reset();
    cancelacion.reset();
    setDecisiones({});
    subida.mutate({ body: { fichero } });
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <input
          ref={selector}
          type="file"
          accept=".xls,.xlsx"
          aria-label="Excel del mes"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            subir(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <Button disabled={subida.isPending || ocupado} onClick={() => selector.current?.click()}>
          Importar Excel del mes
        </Button>
      </div>

      {hayAlgoQueMostrar && (
        <Card className="flex flex-col gap-3">
          {subida.isPending && <p className="text-sm text-muted">Leyendo el Excel…</p>}
          {subida.isError && <p className="text-sm text-danger">{mensajeDeError(subida.error)}</p>}

          {pendiente && (
            <div className="flex flex-col gap-2 rounded-control bg-surface p-3 text-sm">
              <p>
                <strong>{pendiente.nombreFichero}</strong>: {pendiente.sesiones} Sesiones de{" "}
                {pendiente.agentes} Agentes, en {pendiente.registrosDeUnidad.length} Registros de
                Unidad.
              </p>
              <p className="text-muted">
                {pendiente.porPractica.tiro} de tiro, {pendiente.porPractica.patio} de patio y{" "}
                {pendiente.porPractica.extensible} de Extensible.
              </p>
              <p className="text-muted">{resumenCuadrante(pendiente)}</p>
              <p className="text-muted">{resumenAnexoExtensible(pendiente)}</p>
              <CambiosImportacion cambios={pendiente.cambios} ignoradas={pendiente.ignoradas} />
              <AvisosImportacion avisos={pendiente.avisos} />
              <TipsDudosos
                casos={pendiente.tipsDudosos}
                decisiones={decisiones}
                onDecidir={(decision) =>
                  setDecisiones((d) => ({ ...d, [decision.caso]: decision }))
                }
              />
              <p className="text-muted">
                Al confirmar se sustituyen las Sesiones del Excel guardadas; las manuales y las
                eliminadas se respetan.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={ocupado || faltanDecisiones}
                  onClick={() =>
                    confirmacion.mutate({
                      path: { id: pendiente.id },
                      body: { decisiones: Object.values(decisiones) },
                    })
                  }
                >
                  Confirmar importación
                </Button>
                <Button
                  variant="secondary"
                  disabled={ocupado}
                  onClick={() => cancelacion.mutate({ path: { id: pendiente.id } })}
                >
                  Cancelar
                </Button>
              </div>
              {confirmacion.isError && (
                <p className="text-danger">{mensajeDeError(confirmacion.error)}</p>
              )}
              {cancelacion.isError && (
                <p className="text-danger">{mensajeDeError(cancelacion.error)}</p>
              )}
            </div>
          )}

          {cancelacion.isSuccess && (
            <p className="text-sm text-muted">Importación cancelada: no se ha guardado nada.</p>
          )}

          {confirmacion.data && (
            <p className="text-sm text-success">
              Importación guardada: {confirmacion.data.sesiones} Sesiones de{" "}
              {confirmacion.data.nombreFichero}.
              {confirmacion.data.equivalenciasCreadas > 0 &&
                (confirmacion.data.equivalenciasCreadas === 1
                  ? " 1 Equivalencia de TIP nueva."
                  : ` ${confirmacion.data.equivalenciasCreadas} Equivalencias de TIP nuevas.`)}
            </p>
          )}
        </Card>
      )}
    </div>
  );
}

/** Mes y año del Cuadrante, con sus Convocatorias y plazas libres. */
function resumenCuadrante(pendiente: ImportacionPendienteDto): string {
  if (!pendiente.cuadrante) return "El Excel no trae Cuadrante.";
  const nombre = pendiente.mesCuadrante
    ? `Cuadrante de ${mesYAnio(pendiente.mesCuadrante)}`
    : `Cuadrante (${pendiente.cuadrante})`;
  return `${nombre}: ${pendiente.convocatorias} Agentes convocados y ${pendiente.plazasLibres} plazas libres.`;
}

/** Convocados a Extensible y plazas libres del Anexo de Extensible. */
function resumenAnexoExtensible(pendiente: ImportacionPendienteDto): string {
  if (!pendiente.anexoExtensible) return "El Excel no trae Anexo de Extensible.";
  return `Anexo de Extensible: ${pendiente.convocadosExtensible} Convocados a Extensible y ${pendiente.plazasLibresExtensible} plazas libres.`;
}
