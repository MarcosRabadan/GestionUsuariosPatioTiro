import { Navigate, type RouteObject } from "react-router-dom";
import { AdminShell } from "./components/layout/AdminShell";
import { LoginPage } from "./pages/LoginPage";
import { UsersPage } from "./pages/UsersPage";

export const routes: RouteObject[] = [
  { path: "/login", element: <LoginPage /> },
  {
    element: <AdminShell />,
    children: [{ path: "/", element: <UsersPage /> }],
  },
  { path: "*", element: <Navigate to="/" replace /> },
];
