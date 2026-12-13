# Habits

Personal habit tracker. Stack in `docs/adr/0001-stack.md`. Requires **Node 26**.

## Screenshots

![Habit list with weekly streaks](docs/img/1-main.png)

![Habit detail with record, heatmap and monthly calendar](docs/img/2-habit.png)

## Version

[Semantic versioning](https://semver.org/). The current version is `0.7.0` and
lives in `package.json` (`version`). To release, run:

```sh
mise run release          # patch: 0.7.0 -> 0.7.1
mise run release minor    # 0.7.0 -> 0.8.0
mise run release major    # 0.7.0 -> 1.0.0
```

It bumps `package.json`, creates the commit and tag, and builds the Docker image.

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

Migrations run automatically on startup. If the existing file does not match
the expected schema, the server writes a backup next to it
(`habits.db.backup-<timestamp>`), creates a new empty database and starts. The
old data stays in the backup file.

## API

| Method | Route                                       | What it does                                 |
| ------ | ------------------------------------------- | -------------------------------------------- |
| GET    | `/api/health`                               | status                                       |
| GET    | `/api/users`                                | list users with `avatarUrl`                  |
| POST   | `/api/users`                                | create `{ name, email? }`                    |
| PATCH  | `/api/users/:userId`                        | edit `name/email`                            |
| DELETE | `/api/users/:userId`                        | delete the user with their habits and checks |
| GET    | `/api/users/:userId/habits`                 | `{ today, days, habits[] }`                  |
| GET    | `/api/users/:userId/state`                  | every habit with all its checks (for sync)   |
| GET    | `/api/users/:userId/habits/:id`             | detail with history, streak and record       |
| POST   | `/api/users/:userId/habits`                 | create `{ name, quota?, color? }`            |
| PATCH  | `/api/users/:userId/habits/:id`             | edit `name/quota/color/archived`             |
| DELETE | `/api/users/:userId/habits/:id`             | delete the habit with its checks             |
| PUT    | `/api/users/:userId/habits/:id/checks/:day` | mark `YYYY-MM-DD` (idempotent)               |
| DELETE | `/api/users/:userId/habits/:id/checks/:day` | unmark                                       |
| GET    | `/api/users/:userId/export`                 | download that user's backup                  |
| POST   | `/api/users/:userId/import`                 | import a backup into that user               |

Habits belong to one user. Import and export act on the user in the route; the
backup does not include the user. A user's email is optional and is used only
to fetch the Gravatar picture.

## Offline

The app keeps a local copy of the selected user's habits and checks in
`localStorage`. Without a connection it reads and writes that copy: marking,
creating, editing, archiving and deleting habits all work. When the server is
reachable again it sends the pending changes and then pulls
`/api/users/:userId/state`; the server remains the source of truth. Users,
import and export need a connection. The broken-wifi icon next to **Ajustes**
retries the connection, and the banner shows how many changes are pending.
Creating a habit offline uses an id generated on the device, which the server
accepts. The decision and its limits are in
[`docs/adr/0003-offline-sync.md`](docs/adr/0003-offline-sync.md).

## Build

```sh
npm run build
npm start        # serves dist + API on :3000
```

## Lint and formatting (Oxc)

```sh
npm test          # server, shared and client tests
npm run lint      # oxlint
npm run format    # oxfmt (writes)
npm run format:check
```

## Docker image

```sh
mise run image
mkdir -p /DATA/AppData/habits
sudo chown 1000:1000 /DATA/AppData/habits
docker run --rm -p 3000:3000 -v /DATA/AppData/habits:/data habits
```

`mise run image` tags the image as `habits:<version>` and `habits`, and passes the
short commit as `GIT_COMMIT` automatically.

The version and commit shown in **Ajustes → Acerca de** are baked at build time.
The version is read from `package.json`, so Docker picks it up on its own: no
build-arg is needed. The commit comes from the local repo in development; outside
a repo it falls back to `dev`.
With compose, build the image first and then start it:

```sh
mise run image
docker compose up -d
```

### CasaOS

`deploy/casaos/docker-compose.yml` is the CasaOS app definition: published on
port `3060` behind `habits.pi5.lan`, `TZ=America/Merida`, and the data at
`/DATA/AppData/habits/data`. It assumes the image already exists, so build it
first with `mise run image`. CasaOS keeps its own copy of the app, so after
editing it in the UI, copy the result back into that file.

Build **on the device** (arm64 on the Pi) so the image matches its architecture.
From x86, with qemu registered:

```sh
DOCKER_DEFAULT_PLATFORM=linux/arm64 mise run image
```

The image supports `arm64` and `amd64`; there is no `arm/v7` (32-bit).

Open <http://localhost:3000>. The image uses UTC by default (`TZ` can override
it) and `DATABASE_PATH=/data/habits.db`.

On hosts with Podman, the same commands work with `podman` instead of `docker`.

## Data (SQLite)

It is a single file. The path is set by `DATABASE_PATH`.

- **Development**: `./data/habits.db` by default (relative to the repo).
- **Container**: `/data/habits.db`, bind-mounted from the casaOS app-data
  directory `/DATA/AppData/habits` (override with `DATA_DIR`). The CasaOS
  definition mounts `/DATA/AppData/habits/data` instead, so its file is
  `/DATA/AppData/habits/data/habits.db`.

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
