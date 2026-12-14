# CLAUDE.md

Instrucciones para Claude Code en este repositorio.

Control de qué Agentes han hecho las Prácticas obligatorias de cada Actividad, a partir del
Excel mensual. El vocabulario está en `CONTEXT.md`: úsalo tal cual en código, issues y tests.

La app la usa una sola persona en su equipo (ADR 0001): SQLite en un único archivo, un solo proceso
(el backend sirve también la web compilada) y sin identificarse.

## Requisitos locales

- Node 22+ y pnpm 10.
- `apps/backend/.env.local` (`pnpm env:init` lo crea desde `.env.example`). Nunca se sube un `.env`.
- La base de datos es el archivo `apps/backend/data/patio-tiro.db` (ignorado por git). Copia de seguridad = copiar el archivo.
- Arranque para la persona que la usa: doble clic en `iniciar.bat` (compila si hace falta, aplica migraciones, arranca y abre http://127.0.0.1:4000). Ver [README.md](README.md).
- Instalación y actualización en su equipo: `instalar.bat` descarga `main` de GitHub en `%LOCALAPPDATA%\PatioTiro` sin tocar `apps/backend/data` ni `.env.local`, y crea los accesos del escritorio (icono `patio-tiro.ico`). Lo que se fusiona en `main` le llega al actualizar.

## Comandos

```bash
pnpm local            # install + entorno + migraciones + cliente + apps en modo desarrollo
pnpm dev              # web (3000, con proxy de /api) y API (4000) en paralelo
pnpm build | lint | test
pnpm generate         # regenera openapi.json y el cliente tipado
pnpm db:migrate       # prisma migrate dev
pnpm db:deploy        # prisma migrate deploy (lo usa iniciar.bat)
pnpm --filter @patio-tiro/backend test      # solo tests del backend
pnpm --filter @patio-tiro/web-app test      # solo tests de la web
```

## Arquitectura

```
iniciar.bat         → arranque con doble clic (Windows)
apps/web-app        → la web (React + Vite); compilada, la sirve el backend
apps/backend        → API REST NestJS (Prisma + SQLite, puerto 4000, /api/v1/*) que sirve también la web
packages/api-types  → cliente generado desde OpenAPI — nunca editar src/ a mano
packages/ui         → componentes React compartidos + tokens de la marca (globals.css)
packages/typescript-config, packages/eslint-config → configuración compartida
```

Entidades (Prisma): `Agente`, `Unidad`, `Sesion` e `Importacion`. La Actividad no es una tabla: sale de la fecha
(`src/actividades/calendario.ts`) y cada Sesión guarda su año y número.
Si un Agente está de baja en una Actividad lo decide una sola función pura, `src/bajas/baja.ts` (la Baja
se solapa con la Actividad): todo lo que lo necesite la usa.

El Excel pasa por tres piezas del backend:

- `src/libro/lector-libro.ts`: lo único que conoce SheetJS (`xlsx`). Devuelve pestañas con sus celdas.
- `src/libro/interpretacion/`: módulo puro que convierte las pestañas en Sesiones (cabeceras, fechas,
  OBSERVACIONES, TIP, alias de Unidad). Las reglas nuevas del Excel se añaden aquí, con tests unitarios.
- `src/importaciones/`: subir (interpreta y deja una importación pendiente en memoria) y confirmar
  (sustituye las Sesiones de origen EXCEL en una transacción). Las correcciones a mano se aplican en
  `src/importaciones/correcciones.ts`, que fija el orden: Equivalencias → Agentes borrados → Sesiones
  eliminadas → unión con las Sesiones manuales.

El Excel completo (`src/excel-completo/`) hace el camino inverso: `libro-completo.ts` (puro) arma las
pestañas con la estructura del mensual y `src/libro/escritor-libro.ts` las escribe con SheetJS. Tiene
que poder volver a importarse sin avisos: un cambio en la interpretación pide revisar también este módulo.

## Convenciones del backend

- Un módulo por dominio: controller + service + DTOs. `health/` es el ejemplo mínimo.
- `PrismaService` es global: se inyecta, no se importa `PrismaModule` en cada módulo.
- Acceso denegado por defecto: cada ruta declara `@Public()` (`src/access/access.decorator.ts`). Sin declaración responde 403. La decisión vive en `src/access/access.ts` y tiene tests. No hay cuentas ni identificación.
- Variables de entorno nuevas → esquema Zod en `src/env.validation.ts` (usa `.passthrough()`), y en `.env.example`.
- DTOs con `class-validator`; `ValidationPipe` global con `whitelist` y `transform` (`src/app-setup.ts`, compartido por `main.ts` y los tests).
- Swagger en todos los controllers, con respuestas tipadas (`@ApiOkResponse({ type })`…): de ahí sale el cliente.
- Los módulos nuevos se registran una vez, en `src/public-api.module.ts`. La documentación y `generate-spec.ts` salen de ahí.
- Tests HTTP en `test/integration/<modulo>/` con supertest y `createTestApp()`. Corren contra una base SQLite temporal que se crea vacía (con las migraciones) en cada ejecución y se borra al terminar; nunca tocan el archivo de datos real.
- Nunca se usan datos reales en tests ni en el repositorio: solo datos inventados. Los libros de Excel de
  los tests se construyen en memoria con `construirLibro()` (`test/integration/support/libro.ts`).

## Convenciones de las webs

- Cada funcionalidad en `src/features/<feature>/` con `components/`, `hooks/`, `utils/` e `index.ts` como API pública.
- Las llamadas a la API usan los `…Options` / `…Mutation` generados con React Query. Nada de `fetch` a mano.
- El cliente se configura una vez (`services/api/client.ts`). La API está en el mismo origen que la web.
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
