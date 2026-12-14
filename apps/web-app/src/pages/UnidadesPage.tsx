import { AgentesBorrados } from "../features/agentes-borrados";
import { CifrasDeUnidades } from "../features/unidades";

/** Unidades: cada sección es independiente y se añade debajo de la anterior. */
export function UnidadesPage() {
  return (
    <div className="flex w-full max-w-5xl flex-col gap-8">
      <h1 className="text-xl font-semibold">Unidades</h1>
      <CifrasDeUnidades />
      <AgentesBorrados />
    </div>
  );
}
