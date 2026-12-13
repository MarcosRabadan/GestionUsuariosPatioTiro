# eslint-config

Configuración ESLint compartida (flat config). Exporta dos variantes:

- `node` — backend y scripts (globals de Node y Jest).
- `react` — apps y paquetes React (reglas de hooks, globals del navegador).

Las dos prohíben `any` y las variables sin usar (salvo las que empiezan por `_`).
