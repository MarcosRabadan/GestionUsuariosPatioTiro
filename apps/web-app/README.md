# web-app

La web de la app. React + Vite + Tailwind. No hace falta identificarse.

Compilada (`pnpm build`), la sirve el backend desde su mismo puerto (http://127.0.0.1:4000).
En desarrollo, `pnpm dev` la arranca en el puerto 3000 y Vite pasa las llamadas a `/api` al
backend del puerto 4000.

## Comandos

- `pnpm --filter @patio-tiro/web-app dev` — servidor de desarrollo en el puerto 3000.
- `pnpm --filter @patio-tiro/web-app test` — tests con Vitest.

`VITE_API_URL` cambia la dirección del backend (por defecto, el mismo origen que la web).

## Estructura

```
public/                    Archivos estáticos
src/
  main.tsx, App.tsx        Arranque, React Query y router
  assets/styles/           globals.css: Tailwind + tokens de @patio-tiro/ui
  components/ui/           Primitivas propias de esta app
  components/shared/       Piezas reutilizadas entre features
  features/<feature>/      Una carpeta por funcionalidad
    components/  hooks/  utils/  index.ts (API pública de la feature)
  layout/                  AppShell: cabecera y contenido
  pages/                   Inicio y 404
  routes/                  Definición de rutas
  services/api/            Configuración del cliente generado (URL)
  test/                    setup, renderRoute + stubApi y tests de pantalla
```
