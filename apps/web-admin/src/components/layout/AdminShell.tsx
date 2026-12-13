import { Button } from "@patio-tiro/ui";
import { useEffect } from "react";
import { Navigate, NavLink, Outlet } from "react-router-dom";
import { useSession } from "../../features/session";

const NAV = [{ to: "/", label: "Usuarios" }];

/** Marco del panel. Solo deja pasar a usuarios con rol Admin. */
export function AdminShell() {
  const session = useSession();
  // Hay token pero /me no devuelve usuario: caducado o inválido.
  const expired = session.token !== null && !session.isLoading && !session.user;
  const { signOut } = session;

  useEffect(() => {
    if (expired) signOut();
  }, [expired, signOut]);

  if (!session.token || expired) return <Navigate to="/login" replace />;
  if (session.isLoading || !session.user) {
    return <p className="p-8 text-sm text-muted">Cargando…</p>;
  }
  if (session.user.role !== "Admin") {
    return (
      <div className="mx-auto mt-24 max-w-sm text-center">
        <h1 className="text-xl font-semibold">Sin permiso</h1>
        <p className="mt-2 text-sm text-muted">Este panel es solo para administradores.</p>
        <Button variant="secondary" className="mt-6" onClick={session.signOut}>
          Salir
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-56 flex-col border-r border-border bg-surface p-4">
        <span className="mb-6 font-semibold">Backoffice</span>
        <nav className="flex flex-col gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end
              className={({ isActive }) =>
                `rounded-control px-3 py-2 text-sm ${isActive ? "bg-background font-medium" : "text-muted"}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto text-sm">
          <p className="truncate text-muted">{session.user.email}</p>
          <Button variant="ghost" className="mt-2 w-full" onClick={session.signOut}>
            Salir
          </Button>
        </div>
      </aside>
      <main className="flex-1 p-8">
        <Outlet />
      </main>
    </div>
  );
}
