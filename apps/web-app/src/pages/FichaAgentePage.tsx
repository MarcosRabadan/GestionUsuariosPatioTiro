import { Link, useParams } from "react-router-dom";
import { FichaAgente } from "../features/ficha-agente";

export function FichaAgentePage() {
  const { tip = "" } = useParams();
  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <Link to="/" className="text-sm font-medium text-primary">
        ← Volver a la lista
      </Link>
      <FichaAgente tip={tip} />
    </div>
  );
}
