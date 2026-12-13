# web-app

App de cliente, mobile-first. React + Vite + Tailwind, puerto 3000. Se usa sin cuenta; entrar es opcional.

## Comandos

- `pnpm --filter @patio-tiro/web-app dev` — servidor en el puerto 3000.
- `pnpm --filter @patio-tiro/web-app test` — tests con Vitest.

`VITE_API_URL` cambia la dirección del backend (por defecto `http://localhost:4000`).

## Estructura

```
public/                    favicon, manifest, _redirects (SPA)
src/
  main.tsx, App.tsx        Arranque, React Query y router
  assets/styles/           globals.css: Tailwind + tokens de @patio-tiro/ui
  components/ui/           Primitivas propias de esta app
  components/shared/       Piezas reutilizadas entre features
  features/<feature>/      Una carpeta por funcionalidad
    components/  hooks/  utils/  index.ts (API pública de la feature)
  features/session/        Token, /me, formulario de entrada y registro
  layout/                  AppShell: cabecera y contenido
  pages/                   Inicio, entrar, crear cuenta, 404
  routes/                  Definición de rutas
  services/api/            Configuración del cliente generado (URL y token)
  services/storage/        localStorage a prueba de fallos
  test/                    setup, renderRoute + stubApi y tests de pantalla
```
