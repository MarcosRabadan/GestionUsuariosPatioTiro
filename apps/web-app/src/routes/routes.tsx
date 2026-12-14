import type { RouteObject } from "react-router-dom";
import { AppShell } from "../layout/AppShell";
import { EquivalenciasPage } from "../pages/EquivalenciasPage";
import { FichaAgentePage } from "../pages/FichaAgentePage";
import { HomePage } from "../pages/HomePage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { NuevoAgentePage } from "../pages/NuevoAgentePage";
import { SinSesionesPage } from "../pages/SinSesionesPage";
import { UnidadesPage } from "../pages/UnidadesPage";

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/agentes/:tip", element: <FichaAgentePage /> },
      { path: "/sin-sesiones", element: <SinSesionesPage /> },
      { path: "/equivalencias", element: <EquivalenciasPage /> },
      { path: "/unidades", element: <UnidadesPage /> },
      { path: "/nuevo-agente", element: <NuevoAgentePage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
