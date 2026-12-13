# Gestión de usuarios del patio de tiro

Plantilla de referencia con la estructura de SoundPilot: una app de cliente, un backoffice y una
API, con base de datos, login, cliente de API generado, tests, CI y las skills de agente listas.
No tiene dominio propio: la única tabla es `User`.

## Stack

- **Monorepo**: Turborepo + pnpm workspaces (`apps/*`, `packages/*`).
- **Backend**: NestJS + Prisma + PostgreSQL, API REST bajo `/api/v1/*`, Swagger, JWT.
- **Frontends**: React 19 + Vite + Tailwind v4 + React Router + React Query.
- **Cliente API tipado**: generado desde la especificación OpenAPI del backend (hey-api).
- **Infra local**: Docker Compose (PostgreSQL + pgweb).
- **Calidad**: ESLint, Prettier, Jest (backend), Vitest + Testing Library (webs), husky + lint-staged.
- **CI**: GitHub Actions en cada pull request y en cada push a `main`.

## Arrancar

Requisitos: Node 20+, pnpm 10 y Docker abierto.

```bash
pnpm local
```

Eso instala, crea `apps/backend/.env.local`, levanta PostgreSQL, aplica las migraciones, crea el
usuario Admin, genera el cliente de la API y arranca las tres apps. Los días siguientes:

```bash
pnpm infra:up  # levanta PostgreSQL y pgweb (si no estaban ya)
pnpm dev       # app, backoffice y backend
```

| Servicio   | URL                                                            |
| ---------- | -------------------------------------------------------------- |
| App        | http://localhost:3000                                          |
| Backoffice | http://localhost:3001                                          |
| Backend    | http://localhost:4000/api/v1/health                            |
| Swagger    | http://localhost:4000/api/docs                                 |
| pgweb      | http://localhost:8083                                          |
| PostgreSQL | localhost:5435 (usuario y clave `postgres`, base `patio_tiro`) |

**Usuario Admin local**: `admin@example.com` / `admin1234` (se cambian en `apps/backend/.env.local`).

PostgreSQL y pgweb usan 5435 y 8083 para no chocar con otro proyecto en 5433/8081. Se cambian con
`DB_PORT` y `PGWEB_PORT`; `DATABASE_URL` en `apps/backend/.env.local` debe usar el mismo puerto.

## Qué trae

**Backend** (`apps/backend`)

- `POST /auth/register`, `POST /auth/login` → token JWT. Máximo 5 intentos cada 15 minutos por IP.
- `GET /me` → el usuario de la sesión.
- `GET/PATCH/DELETE /users/...` → gestión de usuarios, solo Admin.
- `GET /health` → estado del backend y de la base de datos.
- Acceso denegado por defecto: una ruta sin `@Public()`, `@Authenticated()` o `@Admin()` responde 403.
- Variables de entorno validadas con Zod al arrancar.

**App** (`apps/web-app`): inicio con el estado del backend, entrar, crear cuenta y salir. Se usa sin cuenta.

**Backoffice** (`apps/web-admin`): login, acceso solo para Admin y lista de usuarios con cambio de rol y borrado.

**Paquetes**

- `@patio-tiro/api-types` — funciones y hooks de React Query generados desde el backend.
- `@patio-tiro/ui` — `Button`, `Input`, `Label`, `Card` y los tokens de la marca en `globals.css`.
- `@patio-tiro/eslint-config`, `@patio-tiro/typescript-config` — configuración compartida.

## Comandos

| Comando            | Qué hace                                                              |
| ------------------ | --------------------------------------------------------------------- |
| `pnpm local`       | Todo desde cero: install, entorno, base de datos, seed, cliente, apps |
| `pnpm dev`         | Arranca las tres apps en paralelo                                     |
| `pnpm build`       | Compila todo (genera antes el cliente de la API)                      |
| `pnpm lint`        | ESLint en todos los paquetes                                          |
| `pnpm test`        | Tests de backend y webs                                               |
| `pnpm format`      | Prettier en todo el repo                                              |
| `pnpm generate`    | Regenera `openapi.json` y el cliente de la API                        |
| `pnpm infra:up`    | Levanta PostgreSQL y pgweb y espera a que estén listos                |
| `pnpm infra:down`  | Para los contenedores (los datos se conservan en el volumen)          |
| `pnpm env:init`    | Crea `apps/backend/.env.local` desde `.env.example` si no existe      |
| `pnpm db:migrate`  | `prisma migrate dev`: crea y aplica migraciones                       |
| `pnpm db:deploy`   | `prisma migrate deploy`: aplica migraciones (CI y producción)         |
| `pnpm db:seed`     | Crea o actualiza el usuario Admin                                     |
| `pnpm db:generate` | Regenera el cliente de Prisma                                         |
| `pnpm db:studio`   | Abre Prisma Studio                                                    |

## Cómo se añade una funcionalidad

1. **Tabla**: modelo en `apps/backend/prisma/schema.prisma` → `pnpm db:migrate`.
2. **API**: carpeta `apps/backend/src/<dominio>/` con module, controller, service y DTOs (copia la
   forma de `users/`). Cada ruta declara su acceso y sus `@Api…Response`. Registra el módulo en
   `src/public-api.module.ts`.
3. **Cliente**: `pnpm generate`. Aparecen `<dominio><Método>Options` y `…Mutation` en `@patio-tiro/api-types`.
4. **Pantalla**: `features/<dominio>/` en la app que toque, con sus hooks usando esos `Options`.
5. **Tests**: unitarios en `apps/backend/test/unit/<dominio>/` y de pantalla en `src/test/` de cada web.

Si `prisma generate` falla en Windows con `EPERM`, un `pnpm dev` tiene abierto el motor de Prisma:
páralo, regenera y vuelve a arrancar.

## Calidad

- **Pre-commit** (husky): Prettier sobre lo que subes, después `pnpm lint` y `pnpm test`.
- **CI** (`.github/workflows/ci.yml`): instala, aplica migraciones a un PostgreSQL limpio, build,
  lint y tests.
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
│   ├── backend/             API NestJS (puerto 4000)
│   ├── web-app/             App de cliente, mobile-first (puerto 3000)
│   └── web-admin/           Backoffice para Admin (puerto 3001)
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
├── docker-compose.yml       PostgreSQL + pgweb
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

## Cómo empezar un proyecto nuevo desde aquí

1. En GitHub, **Use this template** → crea tu repo y clónalo (o copia la carpeta).
2. Busca y reemplaza el scope `@patio-tiro/` por el tuyo (p. ej. `@miproyecto/`).
3. Cambia el nombre de la base de datos (`app`) y del proyecto Docker (`plantilla`) en
   `docker-compose.yml`, `.env.example` y `ci.yml`.
4. Si otro proyecto usa ya 5435 u 8083, cambia los puertos en esos mismos ficheros.
5. Cambia los títulos en `apps/*/index.html` y en `apps/backend/src/swagger.ts`.
6. Rellena `CLAUDE.md`, `CONTEXT.md` y `docs/agents/issue-tracker.md` con tu repo.
7. Sustituye los colores de `packages/ui/src/globals.css` por los de tu marca.
8. `pnpm local`.
