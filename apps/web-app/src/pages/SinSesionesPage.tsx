import { SinSesiones } from "../features/sin-sesiones";

export function SinSesionesPage() {
  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Sin Sesiones</h1>
        <p className="text-sm text-muted">
          Agentes con Sesiones en Actividades anteriores, pero ninguna en la que se consulta. No son
          Pendientes: no figuran en el Excel de esta Actividad. Da de baja a quien ya no tenga que
          hacer las prácticas (por ejemplo, porque ha dejado la Unidad); la Baja se mantiene entre
          importaciones y se cambia en su ficha.
        </p>
      </div>
      <SinSesiones />
    </div>
  );
}
