# Gestión de las prácticas del patio de tiro

Control de qué Agentes han hecho las prácticas de tiro y patio de cada Actividad, a partir del
Excel que llega cada mes. El vocabulario está en [CONTEXT.md](CONTEXT.md).

La usa una sola persona en su propio equipo: no hace falta identificarse, la base de datos es un único archivo
SQLite y todo corre en un solo proceso (el backend sirve también la web). Ver
el ADR 0001 en [docs/adr/](docs/adr/).

## Instalar en el equipo de quien la usa

Pásale el archivo **`instalar.bat`** (adjunto o en un USB). Con un doble clic:

- instala Node si falta (con `winget`; puede pedir permiso una vez),
- descarga la última versión de `main` en `%LOCALAPPDATA%\PatioTiro`, instala y compila,
- crea en el escritorio **«Patio y Tiro»** (abre la app) y **«Actualizar Patio y Tiro»**.

**Actualizar**: con la app cerrada, doble clic en «Actualizar Patio y Tiro». Descarga lo último de
`main` y conserva los datos; antes guarda una copia de la base de datos en
`apps\backend\data\copias`.

## Arrancar

Requisito: [Node](https://nodejs.org) 22 o superior. Nada más.

Doble clic en **`iniciar.bat`**. La primera vez instala las dependencias; después compila lo que
haya cambiado, aplica las migraciones a la base de datos, arranca el servidor y abre el navegador
en http://127.0.0.1:4000. Para pararla, cierra la ventana. Si ya estaba en marcha, solo abre el
navegador.

La página de inicio dice si el backend llega a la base de datos.

## Datos

La base de datos es el archivo `apps/backend/data/patio-tiro.db`. Se crea solo la primera vez.
**Copia de seguridad**: cierra la app y copia ese archivo. No se sube nunca al repositorio.

## Stack

- **Monorepo**: Turborepo + pnpm workspaces (`apps/*`, `packages/*`).
- **Backend**: NestJS + Prisma + SQLite, API REST bajo `/api/v1/*`, Swagger en `/api/docs`.
- **Web**: React 19 + Vite + Tailwind v4 + React Router + React Query.
- **Cliente API tipado**: generado desde la especificación OpenAPI del backend (hey-api).
- **Calidad**: ESLint, Prettier, Jest + supertest (backend), Vitest + Testing Library (web), husky + lint-staged.
- **CI**: GitHub Actions en cada pull request y en cada push a `main`.

## Desarrollo

Requisitos: Node 22+ y pnpm 10.

```bash
pnpm local   # instala, crea .env.local, aplica migraciones, genera el cliente y arranca en modo desarrollo
pnpm dev     # los días siguientes
```

| Servicio            | URL                                 |
| ------------------- | ----------------------------------- |
| Web (desarrollo)    | http://localhost:3000               |
| Backend             | http://127.0.0.1:4000/api/v1/health |
| Swagger             | http://127.0.0.1:4000/api/docs      |
| Web compilada (bat) | http://127.0.0.1:4000               |

En desarrollo, Vite pasa las llamadas a `/api` al backend del puerto 4000.

## Comandos

| Comando            | Qué hace                                                               |
| ------------------ | ---------------------------------------------------------------------- |
| `pnpm local`       | Todo desde cero en modo desarrollo                                     |
| `pnpm dev`         | Arranca web y backend en paralelo, con recarga                         |
| `pnpm build`       | Compila todo (genera antes el cliente de la API)                       |
| `pnpm lint`        | ESLint en todos los paquetes                                           |
| `pnpm test`        | Tests de backend (unitarios y HTTP contra SQLite temporal) y de la web |
| `pnpm format`      | Prettier en todo el repo                                               |
| `pnpm generate`    | Regenera `openapi.json` y el cliente de la API                         |
| `pnpm env:init`    | Crea `apps/backend/.env.local` desde `.env.example` si no existe       |
| `pnpm db:migrate`  | `prisma migrate dev`: crea y aplica migraciones                        |
| `pnpm db:deploy`   | `prisma migrate deploy`: aplica migraciones (iniciar.bat y CI)         |
| `pnpm db:generate` | Regenera el cliente de Prisma                                          |
| `pnpm db:studio`   | Abre Prisma Studio                                                     |

## Cómo se añade una funcionalidad

1. **Tabla**: modelo en `apps/backend/prisma/schema.prisma` → `pnpm db:migrate`.
2. **API**: carpeta `apps/backend/src/<dominio>/` con module, controller, service y DTOs (copia la
   forma de `health/`). Cada ruta declara `@Public()` y sus `@Api…Response`. Registra el módulo en
   `src/public-api.module.ts`.
3. **Cliente**: `pnpm generate`. Aparecen `<dominio><Método>Options` y `…Mutation` en `@patio-tiro/api-types`.
4. **Pantalla**: `features/<dominio>/` en `apps/web-app`, con sus hooks usando esos `Options`.
5. **Tests**: unitarios en `apps/backend/test/unit/<dominio>/`, HTTP en
   `apps/backend/test/integration/<dominio>/` y de pantalla en `apps/web-app/src/test/`. Solo datos
   inventados.

Si `prisma generate` falla en Windows con `EPERM`, un servidor en marcha tiene abierto el motor de
Prisma: páralo, regenera y vuelve a arrancar.

## Calidad

- **Pre-commit** (husky): Prettier sobre lo que subes, después `pnpm lint` y `pnpm test`.
- **CI** (`.github/workflows/ci.yml`): instala, aplica las migraciones a una base SQLite vacía,
  build, lint y tests.
- **Guardarraíles de Claude Code** (`.claude/hooks/block-dangerous-git.mjs`): bloquean `git push`
  a `main`, `push --force`, `reset --hard`, `clean -f`, `branch -D`, `checkout .` y `restore .`.
  El push de una rama y `--force-with-lease` (que usan `/to-pr` y `/ship-issues`) sí pasan.

## Estructura

```
.
├── .agents/skills/          Skills de agente (formato genérico, mismas que .claude/skills)
├── .claude/
│   ├── commands/            Comandos slash (/ship-issues y su worker)
│   ├── hooks/               Bloqueo de comandos git peligrosos
│   ├── skills/              Skills de Claude Code
│   ├── prompt.md            Prompt para el bucle AFK de issues
│   ├── settings.json        Plugins y hooks del proyecto
│   └── ship-config.json     Configuración de /ship-issues (rama base, comandos)
├── .github/workflows/       ci.yml
├── .husky/                  Hook de pre-commit
├── apps/
│   ├── backend/             API NestJS + SQLite (puerto 4000); sirve también la web
│   └── web-app/             La web (React + Vite)
├── packages/
│   ├── api-types/           Cliente API generado (src/ no se edita a mano)
│   ├── ui/                  Componentes compartidos + tokens de la marca
│   ├── typescript-config/   Presets de tsconfig (base, node, react)
│   └── eslint-config/       Configuración ESLint compartida
├── docs/
│   ├── adr/                 Decisiones de arquitectura (0001-titulo.md)
│   ├── agents/              Cómo usan las skills el tracker, las etiquetas y el dominio
│   ├── design-system/       Fuente de verdad del look & feel
│   ├── manual/              Manuales de usuario (con img/)
│   ├── screenshots/         Capturas por issue (<n>-<tema>/)
│   └── specs/               Especificaciones de features antes de implementarlas
├── CLAUDE.md                Instrucciones para el agente
├── CONTEXT.md               Glosario del dominio
├── iniciar.bat              Arranque con doble clic
└── skills-lock.json         Origen y hash de cada skill instalada
```

Cada app y paquete tiene su `README.md` con el detalle de sus carpetas.

## Flujo de trabajo con las skills

1. Idea → `/grilling` o `/grill-with-docs` para afinarla.
2. `/to-spec` → especificación en `docs/specs/` o como issue.
3. `/to-tickets` → issues hijas en GitHub.
4. `/implement` o `/ship-issues <padre>` → implementación (con `/tdd` si aplica).
5. `/code-review` → revisión; `/to-pr` → pull request a `main`.
6. `/domain-modeling` mantiene `CONTEXT.md` y `docs/adr/` al día.
