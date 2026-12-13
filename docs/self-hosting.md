# Self-hosting

## Docker image

Build and run:

```sh
mise run image
mkdir -p /DATA/AppData/habits
sudo chown 1000:1000 /DATA/AppData/habits
docker run --rm -p 3000:3000 -v /DATA/AppData/habits:/data habits
```

`mise run image` tags the image as `habits:<version>` and `habits`, and passes the
short commit as `GIT_COMMIT` automatically. With compose, build the image first
and then start it:

```sh
mise run image
docker compose up -d
```

Open <http://localhost:3000>. The image uses UTC by default (`TZ` can override
it) and `DATABASE_PATH=/data/habits.db`.

On hosts with Podman, the same commands work with `podman` instead of `docker`.

### CasaOS

`../deploy/casaos/docker-compose.yml` is the CasaOS app definition: published on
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

## Data (SQLite)

It is a single file. The path is set by `DATABASE_PATH`.

- **Development**: `./data/habits.db` by default (relative to the repo).
- **Container**: `/data/habits.db`, bind-mounted from the CasaOS app-data
  directory `/DATA/AppData/habits` (override with `DATA_DIR`). The CasaOS
  definition mounts `/DATA/AppData/habits/data` instead, so its file is
  `/DATA/AppData/habits/data/habits.db`.

The container runs as uid 1000, so the host directory must be writable by it:

```sh
mkdir -p /DATA/AppData/habits
sudo chown 1000:1000 /DATA/AppData/habits
```

Migrations live in `drizzle/` and are applied automatically on startup. If the
existing file does not match the expected schema, the server writes a backup
next to it (`habits.db.backup-<timestamp>`), creates a new empty database and
starts. The old data stays in the backup file.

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
