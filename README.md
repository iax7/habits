# Habits

Personal habit tracker. Stack in `docs/adr/0001-stack.md`. Requires **Node 26**.

## Screenshots

![Habit list with weekly streaks](docs/img/1-main.png)

![Habit detail with record, heatmap and monthly calendar](docs/img/2-habit.png)

## Development

```sh
npm install
npm run dev
```

Client at <http://localhost:5173>, API at <http://localhost:3001> (the client
proxies `/api`).

## Database

SQLite at `DATABASE_PATH` (default `./data/habits.db`). Migrations live in
`drizzle/` and are applied automatically on startup. To change the schema:

```sh
# edit server/db/schema.ts
npm run db:generate    # generates drizzle/NNNN_*.sql
```

## API

| Method | Route                         | What it does                           |
| ------ | ----------------------------- | -------------------------------------- |
| GET    | `/api/health`                 | status                                 |
| GET    | `/api/habits`                 | `{ today, days, habits[] }`            |
| GET    | `/api/habits/:id`             | detail with history, streak and record |
| POST   | `/api/habits`                 | create `{ name, quota?, color? }`      |
| PATCH  | `/api/habits/:id`             | edit `name/quota/color/archived`       |
| PUT    | `/api/habits/:id/checks/:day` | mark `YYYY-MM-DD` (idempotent)         |
| DELETE | `/api/habits/:id/checks/:day` | unmark                                 |

## Build

```sh
npm run build
npm start        # serves dist + API on :3000
```

## Lint and formatting (Oxc)

```sh
npm test          # weekly streaks
npm run lint      # oxlint
npm run format    # oxfmt (writes)
npm run format:check
```

## Docker image

```sh
docker build \
  --build-arg GIT_COMMIT=$(git rev-parse --short HEAD) \
  -t habits .
docker run --rm -p 3000:3000 -v habits-data:/data habits
```

The commit and build date shown in **Ajustes → Acerca de** are baked at
build time. In development they come from the local repo. In Docker, without
`--build-arg GIT_COMMIT` (and with no `.git` in the context) the commit falls
back to `dev`.
With compose, export the value before generating the image:

```sh
export GIT_COMMIT=$(git rev-parse --short HEAD)
docker compose build
docker compose up -d
```

Build **on the device** (arm64 on the Pi) so the image matches its architecture.
From x86, with qemu registered:

```sh
docker build \
  --platform linux/arm64 \
  --build-arg GIT_COMMIT=$(git rev-parse --short HEAD) \
  -t habits .
```

The image supports `arm64` and `amd64`; there is no `arm/v7` (32-bit).

Open <http://localhost:3000>. The image uses `TZ=America/Merida` and
`DATABASE_PATH=/data/habits.db`.

On hosts with Podman, the same commands work with `podman` instead of `docker`.

## Data (SQLite)

It is a single file. The path is set by `DATABASE_PATH`.

- **Development**: `./data/habits.db` by default (relative to the repo).
- **Container**: `/data/habits.db`, inside the `habits-data` volume.

To find where the volume landed on the host:

```sh
docker volume inspect habits-data --format '{{.Mountpoint}}'
```

To view and move it as a normal file, use a **bind mount** instead of a named
volume:

```sh
mkdir -p "$HOME/habits-data"
docker run --rm -p 3000:3000 -v "$HOME/habits-data:/data" habits
# the database ends up at ~/habits-data/habits.db
```

Before copying or moving it, stop the container: SQLite in WAL mode also has
`-wal` and `-shm` next to the `.db`. With the container stopped, copy only
`habits.db`. While hot, use `sqlite3 habits.db ".backup backup.db"`.
