import { Button } from "@patio-tiro/ui";
import { Link, Outlet } from "react-router-dom";
import { useSession } from "../features/session";

/** Cabecera y contenido de todas las páginas de la app. */
export function AppShell() {
  const session = useSession();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <Link to="/" className="font-semibold">
          App
        </Link>
        {session.user ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted">{session.user.name}</span>
            <Button variant="ghost" onClick={session.signOut}>
              Salir
            </Button>
          </div>
        ) : (
          <Link to="/entrar" className="text-sm font-medium">
            Entrar
          </Link>
        )}
      </header>
      <main className="flex flex-1 flex-col px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
