# backend

API REST con NestJS + Prisma + PostgreSQL. Todas las rutas bajo `/api/v1`, Swagger en `/api/docs`.

## Comandos

- `pnpm --filter @patio-tiro/backend dev` — servidor en el puerto 4000 con recarga.
- `pnpm --filter @patio-tiro/backend test` — tests unitarios (`test/unit/`).
- `pnpm --filter @patio-tiro/backend generate:spec` — escribe `openapi.json` (normalmente vía `pnpm generate`).
- `pnpm db:migrate`, `pnpm db:seed`, `pnpm db:studio` desde la raíz.

## Estructura

```
prisma/
  schema.prisma          Modelo de datos (User)
  migrations/            Migraciones (prisma migrate dev)
  seed.ts                Crea o actualiza el Admin (idempotente)
prisma.config.ts         Carga .env.local para la CLI de Prisma
src/
  main.ts                Arranque: prefijo /api/v1, CORS, ValidationPipe, Swagger
  env-bootstrap.ts       Carga .env.local antes que nada
  env.validation.ts      Esquema Zod de variables de entorno
  app.module.ts          Módulo raíz: config, throttler, Prisma, API pública
  public-api.module.ts   Registro único de módulos de la API
  swagger.ts             Documento OpenAPI (docs y generación del cliente)
  generate-spec.ts       Escribe openapi.json sin base de datos ni entorno
  auth/
    access.ts            Decisión de acceso pura (con tests)
    decorators/          @Public, @Authenticated, @Admin, @CurrentUser
    guards/              AccessGuard global (lee el JWT y aplica el acceso)
    dto/                 Login, registro, token
  health/                Módulo mínimo: estado de la base de datos
  users/                 CRUD completo de ejemplo: /me y /users
  prisma/                PrismaService global
  throttling/            Políticas de límites (fijadas por un test)
test/
  unit/<modulo>/         Tests unitarios por módulo
```

Cuando hagan falta, siguen la misma forma: `observability/` (logs y errores), `storage/` (ficheros
en S3), `shared/` (utilidades puras) y `test/integration/` (tests contra PostgreSQL real).
