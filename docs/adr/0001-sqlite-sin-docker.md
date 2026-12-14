# SQLite en un solo proceso, sin Docker

La app la usa una sola persona, en su propio equipo, para cargar el Excel una vez al mes y
consultar los datos. La plantilla trae PostgreSQL en Docker, login y un backoffice. Usamos
SQLite (un único archivo de base de datos, accedido con Prisma) y un solo proceso: el backend
sirve también la web ya compilada, y se arranca con un `.bat`. La única dependencia que hay que
instalar es Node. No hay login y `web-admin` no se usa.

## Opciones consideradas

- **PostgreSQL en Docker (lo que trae la plantilla)**: obliga a instalar Docker Desktop y a
  tenerlo en marcha, y no aporta nada a una sola persona con un volumen de datos pequeño.
- **Ejecutable empaquetado (.exe)**: evita incluso instalar Node, pero complica la
  compilación. Se puede añadir más adelante si hace falta.

## Consecuencias

- Hacer una copia de seguridad es copiar el archivo de la base de datos.
- Lo que dicen `CLAUDE.md` y el README sobre Docker, puertos de PostgreSQL y el rol Admin
  dejará de ser cierto cuando se implemente, y habrá que actualizarlos.
