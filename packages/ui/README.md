# ui

Componentes React compartidos por las dos apps y los tokens de la marca.

- `src/globals.css` — colores, tipografía y radios. Es el único sitio donde vive la marca; cada app
  lo importa después de `@import "tailwindcss";` y los tokens se usan como utilidades
  (`bg-primary`, `text-muted`, `rounded-card`…).
- `src/components/` — `Button` (variantes primary, secondary, ghost, danger), `Input`, `Label`, `Card`.
- `src/lib/cn.ts` — une clases de Tailwind resolviendo conflictos.
- `src/index.ts` — exporta todo.
- React 19 como peer dependency; no se empaqueta React.
