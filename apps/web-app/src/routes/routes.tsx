import type { RouteObject } from "react-router-dom";
import { AppShell } from "../layout/AppShell";
import { HomePage } from "../pages/HomePage";
import { LoginPage } from "../pages/LoginPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { RegisterPage } from "../pages/RegisterPage";

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/entrar", element: <LoginPage /> },
      { path: "/registro", element: <RegisterPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
