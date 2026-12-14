import type { ConflictoDeAltaDto } from "@patio-tiro/api-types";
import { Link } from "react-router-dom";

/** Adónde ir desde el aviso de un alta bloqueada, según su motivo. */
export function EnlaceDeConflicto({ conflicto }: { conflicto: ConflictoDeAltaDto }) {
  if (conflicto.motivo === "AGENTE_BORRADO") {
    // Los Agentes borrados, con su «Recuperar», están en la página de Unidades.
    return (
      <Link to="/unidades" className="underline">
        Recuperarlo en Agentes borrados
      </Link>
    );
  }
  const tip = conflicto.motivo === "TIP_ERRONEO" ? conflicto.tipCorrecto : undefined;
  return (
    <Link to={`/agentes/${tip ?? conflicto.agente.tip}`} className="underline">
      Ver su ficha
    </Link>
  );
}
