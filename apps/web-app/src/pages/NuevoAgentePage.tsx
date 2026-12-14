import { FormularioNuevoAgente } from "../features/nuevo-agente";

/** Alta de un Agente manual, sin Excel. */
export function NuevoAgentePage() {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <h1 className="text-xl font-semibold">Nuevo Agente</h1>
      <p className="text-sm text-muted">
        Da de alta un Agente que no viene en ningún Excel, con las Prácticas que ha hecho: se
        guardan como Sesiones manuales en la Actividad elegida.
      </p>
      <FormularioNuevoAgente />
    </div>
  );
}
