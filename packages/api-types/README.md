# api-types

Cliente API tipado generado desde `apps/backend/openapi.json` con hey-api: tipos, cliente `fetch`
y opciones de React Query.

- `src/` es **generado**: nunca se edita a mano. Cambia DTOs o controllers del backend y ejecuta
  `pnpm generate`.
- `index.ts` (editado a mano) reexporta lo generado.
- Por cada ruta aparecen `<controller><Método>Options` (consultas) y `…Mutation` (escrituras), p. ej.
  `usersFindAllOptions()` o `authLoginMutation()`.
- En Turborepo su `build` regenera siempre y nunca se cachea.
