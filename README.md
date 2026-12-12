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
mkdir -p /DATA/AppData/habits
sudo chown 1000:1000 /DATA/AppData/habits
docker run --rm -p 3000:3000 -v /DATA/AppData/habits:/data habits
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
- **Container**: `/data/habits.db`, bind-mounted from the casaOS app-data
  directory `/DATA/AppData/habits` (override with `DATA_DIR`).

The container runs as uid 1000, so the host directory must be writable by it:

```sh
mkdir -p /DATA/AppData/habits
sudo chown 1000:1000 /DATA/AppData/habits
```

### Move an existing database

Old images used a named volume `habits-data`. With the container stopped, copy
the file into the bind mount:

```sh
docker run --rm \
  -v habits-data:/data \
  -v /DATA/AppData/habits:/out \
  alpine cp /data/habits.db /out/
sudo chown 1000:1000 /DATA/AppData/habits/habits.db
```

Copy only `habits.db`: in WAL mode the `-wal` and `-shm` files are transient and
are checkpointed when the database closes cleanly. While hot, use
`sqlite3 habits.db ".backup backup.db"`.
