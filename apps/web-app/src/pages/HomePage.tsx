import { healthCheckOptions } from "@patio-tiro/api-types";
import { Card } from "@patio-tiro/ui";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "../features/session";

export function HomePage() {
  const session = useSession();
  const health = useQuery(healthCheckOptions());

  const status = health.isLoading
    ? "Comprobando…"
    : health.data?.database === "up"
      ? "Backend y base de datos funcionando"
      : "No se puede conectar con el backend";

  return (
    <Card className="mx-auto w-full max-w-md">
      <h1 className="text-xl font-semibold">
        {session.user ? `Hola, ${session.user.name}` : "Bienvenida"}
      </h1>
      <p className="mt-2 text-sm text-muted">
        Punto de partida de la app. Se puede usar sin cuenta; entrar es opcional.
      </p>
      <p className="mt-6 text-sm" data-testid="health">
        {status}
      </p>
    </Card>
  );
}
