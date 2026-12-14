import { BanderaEspana, cn } from "@patio-tiro/ui";
import { Link, NavLink, Outlet } from "react-router-dom";

const secciones = [
  { to: "/", etiqueta: "Inicio" },
  { to: "/sin-sesiones", etiqueta: "Sin Sesiones" },
  { to: "/unidades", etiqueta: "Unidades" },
  { to: "/nuevo-agente", etiqueta: "Nuevo Agente" },
  { to: "/equivalencias", etiqueta: "Equivalencias de TIP" },
];

/**
 * Marco de todas las páginas, con aire institucional: franja superior, cabecera blanca con el
 * título y la bandera, barra de navegación verde en mayúsculas y pie verde.
 */
export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="bg-primary-dark px-6 py-1 text-xs text-primary-foreground/80">
        Uso interno · Aplicación local
      </div>

      <header className="border-b border-border bg-background">
        <div className="flex items-center gap-4 px-6 py-4">
          {/* El escudo oficial es blanco sobre transparente: se usa como máscara y se pinta
              con el verde de la marca. */}
          <span
            role="img"
            aria-label="Escudo de la Guardia Civil"
            className="block aspect-[156/64] h-14 shrink-0 bg-primary"
            style={{
              maskImage: "url(/escudo-guardia-civil.png)",
              maskSize: "contain",
              maskRepeat: "no-repeat",
              maskPosition: "center",
            }}
          />
          <Link to="/" className="flex flex-col leading-tight">
            <span className="text-xl font-bold uppercase tracking-wide text-primary">
              Patio y Tiro
            </span>
            <span className="text-sm font-semibold text-foreground">
              Plana Mayor UPROSE de les Illes Baleares
            </span>
            <span className="text-xs text-muted">Ejercicios de patio y tiro de UPROSE</span>
          </Link>
          <BanderaEspana className="ml-auto h-6 w-9" />
        </div>
      </header>

      <nav className="border-b-4 border-accent bg-primary text-primary-foreground">
        <ul className="flex px-2">
          {secciones.map((seccion) => (
            <li key={seccion.to}>
              <NavLink
                to={seccion.to}
                end
                className={({ isActive }) =>
                  cn(
                    "block px-4 py-3 text-sm font-semibold uppercase tracking-wide hover:bg-primary-dark",
                    isActive && "bg-primary-dark",
                  )
                }
              >
                {seccion.etiqueta}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <main className="flex w-full flex-1 flex-col px-6 py-6">
        <Outlet />
      </main>

      <footer className="bg-primary-dark px-6 py-4 text-xs text-primary-foreground/80">
        Patio y Tiro · Los datos se guardan solo en este equipo.
      </footer>
    </div>
  );
}
