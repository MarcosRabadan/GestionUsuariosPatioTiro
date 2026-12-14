import {
  agentesManualesCrearMutation,
  agentesManualesEmpleosOptions,
  agentesManualesOpcionesOptions,
  type ActividadElegibleDto,
  type ConflictoDeAltaDto,
  type ErrorDeAltaDto,
  type FichaAgenteDto,
} from "@patio-tiro/api-types";
import { Button, Card, Input, Label } from "@patio-tiro/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { avisoDeExtensible, notaDeBurocratico } from "../utils/ayudas";
import {
  NOMBRE_PRACTICA,
  PRACTICAS,
  validar,
  type DatosDelFormulario,
  type Errores,
} from "../utils/validacion";
import { EnlaceDeConflicto } from "./EnlaceDeConflicto";

const SELECT =
  "h-10 w-full rounded-control border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary";

function vacio(actividad: ActividadElegibleDto | null): DatosDelFormulario {
  return {
    actividad: actividad ? clave(actividad) : "",
    tip: "",
    apellidos: "",
    nombre: "",
    empleo: "",
    unidad: "",
    practicas: {
      TIRO: { marcada: false, fecha: "" },
      PATIO: { marcada: false, fecha: "" },
      EXTENSIBLE: { marcada: false, fecha: "" },
    },
  };
}

/** Clave de una Actividad en el desplegable. */
const clave = ({ anio, numero }: { anio: number; numero: number }) => `${anio}-${numero}`;

/**
 * Alta de un Agente manual: la Actividad, sus datos y al menos una Práctica con su fecha. Al
 * guardar se crean el Agente y sus Sesiones manuales de una vez, y el formulario queda vacío.
 */
export function FormularioNuevoAgente() {
  // Las Actividades y Unidades salen del backend: así hay de dónde elegir sin haber importado nada.
  const opciones = useQuery(agentesManualesOpcionesOptions());
  const actividades = opciones.data?.actividades ?? [];
  const unidades = opciones.data?.unidades ?? [];
  const [datos, setDatos] = useState(() => vacio(null));
  // Hasta que llegan las Actividades, se elige la primera (la en curso).
  const actividadElegida =
    actividades.find((a) => clave(a) === datos.actividad) ?? actividades[0] ?? null;
  const [errores, setErrores] = useState<Errores>({});
  const [conflicto, setConflicto] = useState<ConflictoDeAltaDto | null>(null);
  const [mismoNombre, setMismoNombre] = useState<ConflictoDeAltaDto | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [creado, setCreado] = useState<FichaAgenteDto | null>(null);

  const empleos = useQuery(agentesManualesEmpleosOptions());
  const queryClient = useQueryClient();
  const crear = useMutation({
    ...agentesManualesCrearMutation(),
    onSuccess: (ficha) => {
      setCreado(ficha);
      setDatos(vacio(actividadElegida));
      return queryClient.invalidateQueries();
    },
    onError: (error) => mostrarError(error),
  });

  function mostrarError(error: unknown) {
    if (esConflicto(error) && error.motivo === "MISMO_NOMBRE") return setMismoNombre(error);
    if (esConflicto(error)) return setConflicto(error);
    const { campo, message } = (error ?? {}) as Partial<ErrorDeAltaDto>;
    const texto = Array.isArray(message) ? message.join(". ") : message;
    if (campo && texto) return setErrores({ [campo]: texto });
    setErrorGeneral(texto || "No se ha podido crear el Agente.");
  }

  function enviar(event: FormEvent) {
    event.preventDefault();
    guardar(false);
  }

  /** `esOtraPersona`: la persona ha confirmado que no es el Agente que se llama igual. */
  function guardar(esOtraPersona: boolean) {
    setCreado(null);
    setConflicto(null);
    setMismoNombre(null);
    setErrorGeneral(null);
    const encontrados = validar(datos);
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    if (!actividadElegida) return setErrorGeneral("No se han podido cargar las Actividades.");
    crear.mutate({
      body: {
        actividad: { anio: actividadElegida.anio, numero: actividadElegida.numero },
        tip: datos.tip,
        apellidos: datos.apellidos,
        nombre: datos.nombre,
        empleo: datos.empleo,
        unidad: datos.unidad,
        sesiones: PRACTICAS.filter((p) => datos.practicas[p].marcada).map((practica) => ({
          practica,
          fecha: datos.practicas[practica].fecha,
        })),
        ...(esOtraPersona && { esOtraPersona }),
      },
    });
  }

  const cambiar =
    (campo: "actividad" | "tip" | "apellidos" | "nombre" | "empleo" | "unidad") =>
    (valor: string) => {
      setDatos((d) => ({ ...d, [campo]: valor }));
      // La confirmación era para los datos de antes: con otros, se vuelve a comprobar.
      setMismoNombre(null);
    };

  // Avisos que no impiden guardar, junto a su Práctica.
  const { EXTENSIBLE, PATIO } = datos.practicas;
  const avisos: Partial<Record<keyof typeof datos.practicas, string | null>> = {
    EXTENSIBLE: EXTENSIBLE.marcada ? avisoDeExtensible(EXTENSIBLE.fecha) : null,
    PATIO: notaDeBurocratico(
      unidades.find((u) => u.codigo === datos.unidad),
      PATIO.marcada,
    ),
  };

  const ids = {
    actividad: useId(),
    tip: useId(),
    apellidos: useId(),
    nombre: useId(),
    empleo: useId(),
    unidad: useId(),
    TIRO: useId(),
    PATIO: useId(),
    EXTENSIBLE: useId(),
  };

  return (
    <Card className="flex flex-col gap-4 p-6">
      {creado && (
        <p role="status" className="text-sm font-semibold text-primary">
          Agente creado:{" "}
          <Link to={`/agentes/${creado.tip}`} className="underline">
            {creado.apellidos}, {creado.nombre}
          </Link>
        </p>
      )}
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        <Campo id={ids.actividad} etiqueta="Actividad">
          <select
            id={ids.actividad}
            className={SELECT}
            value={actividadElegida ? clave(actividadElegida) : ""}
            onChange={(e) => cambiar("actividad")(e.target.value)}
            {...descripcion(ids.actividad, errores.actividad)}
          >
            {actividades.map((a) => (
              <option key={clave(a)} value={clave(a)}>
                {a.nombre}
                {a.enCurso ? " (en curso)" : ""}
              </option>
            ))}
          </select>
          <ErrorDeCampo id={ids.actividad} texto={errores.actividad} />
        </Campo>

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id={ids.tip} etiqueta="TIP">
            <Input
              id={ids.tip}
              value={datos.tip}
              placeholder="Z58871S"
              onChange={(e) => cambiar("tip")(e.target.value)}
              {...descripcion(ids.tip, errores.tip ?? conflicto?.message)}
            />
            <ErrorDeCampo id={ids.tip} texto={errores.tip} />
            {conflicto && (
              <p id={`${ids.tip}-error`} className="text-xs text-danger">
                {conflicto.message} <EnlaceDeConflicto conflicto={conflicto} />
              </p>
            )}
          </Campo>
          <Campo id={ids.empleo} etiqueta="Empleo">
            <Input
              id={ids.empleo}
              value={datos.empleo}
              placeholder="GC, CABO 1º…"
              list={`${ids.empleo}-empleos`}
              autoComplete="off"
              onChange={(e) => cambiar("empleo")(e.target.value)}
            />
            {/* Sugiere los Empleos que ya existen; se puede escribir uno nuevo. */}
            <datalist id={`${ids.empleo}-empleos`}>
              {empleos.data?.map((empleo) => (
                <option key={empleo} value={empleo} />
              ))}
            </datalist>
          </Campo>
          <Campo id={ids.apellidos} etiqueta="Apellidos">
            <Input
              id={ids.apellidos}
              value={datos.apellidos}
              onChange={(e) => cambiar("apellidos")(e.target.value)}
              {...descripcion(ids.apellidos, errores.apellidos)}
            />
            <ErrorDeCampo id={ids.apellidos} texto={errores.apellidos} />
          </Campo>
          <Campo id={ids.nombre} etiqueta="Nombre">
            <Input
              id={ids.nombre}
              value={datos.nombre}
              onChange={(e) => cambiar("nombre")(e.target.value)}
              {...descripcion(ids.nombre, errores.nombre)}
            />
            <ErrorDeCampo id={ids.nombre} texto={errores.nombre} />
          </Campo>
          <Campo id={ids.unidad} etiqueta="Unidad">
            <select
              id={ids.unidad}
              className={SELECT}
              value={datos.unidad}
              onChange={(e) => cambiar("unidad")(e.target.value)}
              {...descripcion(ids.unidad, errores.unidad)}
            >
              <option value="">Elige la Unidad…</option>
              {unidades.map((u) => (
                <option key={u.codigo} value={u.codigo}>
                  {u.nombre}
                </option>
              ))}
            </select>
            <ErrorDeCampo id={ids.unidad} texto={errores.unidad} />
          </Campo>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-sm font-semibold">Prácticas hechas</legend>
          {PRACTICAS.map((practica) => {
            const { marcada, fecha } = datos.practicas[practica];
            const id = ids[practica];
            const marcar = (cambio: Partial<{ marcada: boolean; fecha: string }>) =>
              setDatos((d) => ({
                ...d,
                practicas: { ...d.practicas, [practica]: { ...d.practicas[practica], ...cambio } },
              }));
            return (
              <div key={practica} className="flex flex-wrap items-center gap-3">
                <label className="flex w-28 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={marcada}
                    onChange={(e) => marcar({ marcada: e.target.checked })}
                  />
                  {NOMBRE_PRACTICA[practica]}
                </label>
                {marcada && (
                  <div className="flex flex-col gap-1">
                    <Input
                      id={id}
                      type="date"
                      aria-label={`Fecha del ${NOMBRE_PRACTICA[practica]}`}
                      value={fecha}
                      onChange={(e) => marcar({ fecha: e.target.value })}
                      {...descripcion(id, errores[practica])}
                    />
                    <ErrorDeCampo id={id} texto={errores[practica]} />
                  </div>
                )}
                <Aviso texto={avisos[practica]} />
              </div>
            );
          })}
          <ErrorDeCampo id="sesiones" texto={errores.sesiones} />
        </fieldset>

        {mismoNombre && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-control border border-border p-3 text-sm"
          >
            <p>
              {mismoNombre.message}{" "}
              <Link to={`/agentes/${mismoNombre.agente.tip}`} className="underline">
                Ver su ficha
              </Link>
            </p>
            <div>
              <Button type="button" disabled={crear.isPending} onClick={() => guardar(true)}>
                Es otra persona
              </Button>
            </div>
          </div>
        )}
        {errorGeneral && (
          <p role="alert" className="text-sm text-danger">
            {errorGeneral}
          </p>
        )}
        <div className="flex justify-end">
          <Button type="submit" disabled={crear.isPending}>
            Guardar
          </Button>
        </div>
      </form>
    </Card>
  );
}

function Campo({ id, etiqueta, children }: { id: string; etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{etiqueta}</Label>
      {children}
    </div>
  );
}

function ErrorDeCampo({ id, texto }: { id: string; texto?: string }) {
  if (!texto) return null;
  return (
    <p id={`${id}-error`} className="text-xs text-danger">
      {texto}
    </p>
  );
}

/** Aviso que no impide guardar. */
function Aviso({ texto }: { texto?: string | null }) {
  if (!texto) return null;
  return <p className="border-l-2 border-accent pl-2 text-xs">{texto}</p>;
}

/** Enlaza el campo con su error, para que se lea junto a él. */
function descripcion(id: string, error?: string) {
  return error ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {};
}

function esConflicto(error: unknown): error is ConflictoDeAltaDto {
  return Boolean(error && typeof error === "object" && "motivo" in error && "agente" in error);
}
