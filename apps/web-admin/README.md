# web-admin

Backoffice. React + Vite + Tailwind, puerto 3001. Login y acceso solo para usuarios Admin.

## Comandos

- `pnpm --filter @patio-tiro/web-admin dev` — servidor en el puerto 3001.
- `pnpm --filter @patio-tiro/web-admin test` — tests con Vitest.

`VITE_API_URL` cambia la dirección del backend (por defecto `http://localhost:4000`).

## Estructura

```
public/                    favicon, _redirects
src/
  main.tsx, App.tsx        Arranque, React Query y router
  routes.tsx               Rutas: /login y el panel
  assets/styles/           globals.css: Tailwind + tokens de @patio-tiro/ui
  components/layout/       AdminShell: barra lateral y control de acceso por rol
  features/<feature>/      Una carpeta por funcionalidad
  features/session/        Token, /me, formulario de entrada
  lib/                     Configuración del cliente generado
  pages/                   Login, Usuarios
  services/storage/        localStorage a prueba de fallos
  test/                    setup, renderRoute + stubApi y tests de acceso
```

Para añadir una sección: página en `pages/`, ruta hija de `AdminShell` en `routes.tsx` y entrada en
`NAV` de `components/layout/AdminShell.tsx`.
