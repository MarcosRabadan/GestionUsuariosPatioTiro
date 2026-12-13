# CLAUDE.md

Instrucciones para Claude Code en este repositorio. Rellena los huecos marcados con `<…>`.

Gestión de los usuarios de un patio de tiro. El dominio está por definir:
se especifica con `/grilling` y `/to-spec` antes de implementarlo.

## Requisitos locales

- Docker en marcha.
- `apps/backend/.env.local` para desarrollo (`pnpm env:init` lo crea desde `.env.example`). Las variables de producción viven en el panel del proveedor de hosting; nunca se sube un `.env`.
- PostgreSQL escucha en `5432` dentro de Docker y `5435` en el host (pgweb en `8083`).
- Arranque completo desde cero: `pnpm local`. Ver [README.md](README.md).

## Comandos

```bash
pnpm local            # install + entorno + infra + migraciones + seed + cliente + apps
pnpm infra:up         # PostgreSQL + pgweb
pnpm dev              # las tres apps en paralelo (3000 app, 3001 backoffice, 4000 API)
pnpm build | lint | test
pnpm generate         # regenera openapi.json y el cliente tipado
pnpm db:migrate       # prisma migrate dev
pnpm db:seed          # crea o actualiza el Admin (idempotente)
pnpm --filter @patio-tiro/backend test      # solo tests del backend
pnpm --filter @patio-tiro/web-app test      # solo tests de la app
```

## Arquitectura

```
apps/web-app        → app de cliente (React + Vite, mobile-first, se usa sin cuenta)
apps/web-admin      → backoffice (React + Vite, login, solo Admin)
apps/backend        → API REST NestJS (Prisma + PostgreSQL, puerto 4000, /api/v1/*)
packages/api-types  → cliente generado desde OpenAPI — nunca editar src/ a mano
packages/ui         → componentes React compartidos + tokens de la marca (globals.css)
packages/typescript-config, packages/eslint-config → configuración compartida
```

La única entidad es `User` (roles `User` y `Admin`).

## Convenciones del backend

- Un módulo por dominio: controller + service + DTOs. `health/` es el ejemplo mínimo; `users/` el CRUD completo.
- `PrismaService` es global: se inyecta, no se importa `PrismaModule` en cada módulo.
- Acceso denegado por defecto: cada ruta declara `@Public()`, `@Authenticated()` o `@Admin()` (`src/auth/decorators/access.decorator.ts`). Sin declaración responde 403. La decisión vive en `src/auth/access.ts` y tiene tests.
- El usuario de la sesión se obtiene con `@CurrentUser()`.
- Límites de peticiones en `src/throttling/throttle-policies.ts`, fijados por un test: registro e inicio de sesión, 5 intentos cada 15 minutos por IP.
- Variables de entorno nuevas → esquema Zod en `src/env.validation.ts` (usa `.passthrough()`), y en `.env.example`.
- DTOs con `class-validator`; `ValidationPipe` global con `whitelist` y `transform`.
- Swagger en todos los controllers, con respuestas tipadas (`@ApiOkResponse({ type })`…): de ahí sale el cliente.
- Los módulos nuevos se registran una vez, en `src/public-api.module.ts`. La documentación y `generate-spec.ts` salen de ahí.
- Nunca se devuelve `passwordHash`: las respuestas pasan por un DTO (`UserDto.from`).

## Convenciones de las webs

- Cada funcionalidad en `src/features/<feature>/` con `components/`, `hooks/`, `utils/` e `index.ts` como API pública.
- Las llamadas a la API usan los `…Options` / `…Mutation` generados con React Query. Nada de `fetch` a mano.
- El cliente se configura una vez (`services/api/client.ts` en la app, `lib/api-client.ts` en el backoffice).
- Los tests pintan la ruta entera con `renderRoute` y simulan el backend con `stubApi` (`src/test/render-route.tsx`).

## Convenciones generales

- TypeScript en todo. Nada de `any` (ESLint lo prohíbe).
- Tipos de la API desde `@patio-tiro/api-types`; UI compartida en `@patio-tiro/ui`. No se duplica entre apps.
- La marca vive en `packages/ui/src/globals.css`. `docs/design-system/` es la referencia visual cuando exista.
- Prettier con `printWidth` 100; el pre-commit formatea lo que se sube.

## Skills de agente

### Issue tracker

GitHub Issues (`MarcosRabadan/GestionUsuariosPatioTiro`) mediante `gh`. Ver `docs/agents/issue-tracker.md`.

### Etiquetas de triage

needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. Ver `docs/agents/triage-labels.md`.

### Documentación de dominio

Un solo contexto: `CONTEXT.md` + `docs/adr/` en la raíz. Ver `docs/agents/domain.md`.
