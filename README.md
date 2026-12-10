# Hábitos

Habit tracker personal. Stack en `docs/adr/0001-stack.md`. Requiere **Node 26**.

## Desarrollo

```sh
npm install
npm run dev
```

Client en <http://localhost:5173>, API en <http://localhost:3001> (el client
proxya `/api`).

## Base de datos

SQLite en `DATABASE_PATH` (default `./data/habits.db`). Las migraciones viven en
`drizzle/` y se aplican solas al arrancar. Para cambiar el esquema:

```sh
# editar server/db/schema.ts
npm run db:generate    # genera drizzle/NNNN_*.sql
```

## API

| Método | Ruta                          | Qué hace                           |
| ------ | ----------------------------- | ---------------------------------- |
| GET    | `/api/health`                 | estado                             |
| GET    | `/api/habits`                 | `{ today, days, habits[] }`        |
| POST   | `/api/habits`                 | crear `{ name, quota?, color? }`   |
| PATCH  | `/api/habits/:id`             | editar `name/quota/color/archived` |
| PUT    | `/api/habits/:id/checks/:day` | marcar `YYYY-MM-DD` (idempotente)  |
| DELETE | `/api/habits/:id/checks/:day` | desmarcar                          |

## Build

```sh
npm run build
npm start        # sirve dist + API en :3000
```

## Lint y formato (Oxc)

```sh
npm test          # rachas semanales
npm run lint      # oxlint
npm run format    # oxfmt (escribe)
npm run format:check
```

## Imagen con Podman

```sh
podman build -t habits .
podman run --rm -p 3000:3000 -v habits-data:/data habits
```

Buildear **en el device** (arm64 en casaOS) para que la imagen coincida con su
arquitectura. Desde x86, con qemu registrado:

```sh
podman build --platform linux/arm64 -t habits .
```

La imagen soporta `arm64` y `amd64`; no hay `arm/v7` (32 bits).

Abrí <http://localhost:3000>. La imagen usa `TZ=America/Merida` y
`DATABASE_PATH=/data/habits.db`.

## Datos (SQLite)

Es un solo archivo. La ruta la decide `DATABASE_PATH`.

- **Desarrollo**: `./data/habits.db` por defecto (relativo al repo).
- **Contenedor**: `/data/habits.db`, dentro del volumen `habits-data`.

Para saber dónde cayó el volumen en el host:

```sh
podman volume inspect habits-data --format '{{.Mountpoint}}'
```

Para verlo y moverlo como un archivo normal, usá un **bind mount** en vez de un
volumen con nombre:

```sh
mkdir -p "$HOME/habits-data"
podman run --rm -p 3000:3000 -v "$HOME/habits-data:/data" habits
# la base queda en ~/habits-data/habits.db
```

Antes de copiar o moverla, pará el contenedor: SQLite en modo WAL tiene además
`-wal` y `-shm` junto al `.db`. Con el contenedor parado, copiá solo
`habits.db`. En caliente, usá `sqlite3 habits.db ".backup backup.db"`.
