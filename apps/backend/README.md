# backend

API REST con NestJS + Prisma + SQLite. Todas las rutas bajo `/api/v1`, Swagger en `/api/docs`.
Compilado, sirve también la web (`apps/web-app/dist`) desde el mismo puerto: todo lo que no es
`/api/...` es la web.

## Comandos

- `pnpm --filter @patio-tiro/backend dev` — servidor en el puerto 4000 con recarga.
- `pnpm --filter @patio-tiro/backend test` — tests unitarios (`test/unit/`) y HTTP (`test/integration/`).
- `pnpm --filter @patio-tiro/backend generate:spec` — escribe `openapi.json` (normalmente vía `pnpm generate`).
- `pnpm db:migrate`, `pnpm db:deploy`, `pnpm db:studio` desde la raíz.

## Base de datos

SQLite: un único archivo, `data/patio-tiro.db` (lo fija `DATABASE_URL` en `.env.local`, relativa a
`prisma/schema.prisma`). No se sube al repositorio. La copia de seguridad es copiar ese archivo.

## Estructura

```
prisma/
  schema.prisma          Modelo de datos
  migrations/            Migraciones (prisma migrate dev)
prisma.config.ts         Carga .env.local para la CLI de Prisma
data/                    El archivo SQLite (ignorado por git)
src/
  main.ts                Arranque: escucha en 127.0.0.1, Swagger
  app-setup.ts           Prefijo /api/v1, ValidationPipe y la web compilada (main.ts y tests)
  env-bootstrap.ts       Carga .env.local antes que nada
  env.validation.ts      Esquema Zod de variables de entorno
  app.module.ts          Módulo raíz: config, Prisma, acceso, API pública
  public-api.module.ts   Registro único de módulos de la API
  swagger.ts             Documento OpenAPI (docs y generación del cliente)
  generate-spec.ts       Escribe openapi.json sin base de datos ni entorno
  access/                @Public() y el guard global que deniega las rutas sin declarar
  health/                Módulo mínimo: estado de la base de datos
  prisma/                PrismaService global
  web-app/               Sirve la web compilada y devuelve index.html en sus rutas
test/
  unit/<modulo>/         Tests unitarios por módulo
  integration/<modulo>/  Tests HTTP con supertest contra la app entera
  integration/support/   Base SQLite temporal (se crea vacía y se borra en cada ejecución)
                         y createTestApp()
```

Los tests HTTP nunca tocan `data/patio-tiro.db`: `global-setup.ts` crea una base nueva en la
carpeta temporal del sistema, le aplica las migraciones y la pasa por `DATABASE_URL`.
