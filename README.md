<h1 align="center">
  <a href="https://github.com/iax7/habits"><img src="public/icon-512.png" alt="Habits" width="72" valign="middle" /></a> Habits
</h1>

<p align="center">
  <a href="https://github.com/iax7/habits"><img src="https://img.shields.io/github/stars/iax7/habits?style=flat&amp;label=%E2%98%85&amp;color=08C" alt="GitHub stars" /></a>
  <img src="https://img.shields.io/badge/license-MIT-08C?style=flat" alt="License: MIT" />
  <img src="https://img.shields.io/badge/node-26-5FA04E?style=flat&amp;logo=node.js&amp;logoColor=white" alt="Node 26" />
  <img src="https://img.shields.io/badge/SQLite-one%20file-003B57?style=flat&amp;logo=sqlite" alt="SQLite, one file" />
  <img src="https://img.shields.io/badge/offline--first-PWA-5A0FC8?style=flat" alt="Offline-first PWA" />
  <a href="docs/self-hosting.md"><img src="https://img.shields.io/badge/Docker-ready-2496ED?style=flat&amp;logo=docker&amp;logoColor=white" alt="Docker ready" /></a>
</p>

<h2 align="center">Track the small things. Watch them add up.</h2>

<p align="center">
  A personal habit tracker with streaks, heatmaps and a month view. Multi-user,
  offline-first, and all of it lives in one SQLite file you own.
</p>

<h3 align="center"><a href="#getting-started"><ins>Get started</ins></a> &nbsp;·&nbsp; <a href="docs/api.md"><ins>Explore the API →</ins></a> &nbsp;·&nbsp; <a href="docs/self-hosting.md"><ins>Self-host it →</ins></a></h3>

<p align="center">
  <img src="deploy/casaos/screenshot-1.png" alt="Habit list with a weekly checklist, per-habit colors, progress against each quota, and current streaks" width="960" />
</p>

## Features

<table>
<tr>
<td width="50%" valign="middle">

### Streaks that stay visible

Every habit shows its weekly checklist, progress against its quota, and current streak. Colors are per habit, so the list reads at a glance.

[Stack and decisions](docs/adr/0001-stack.md) · [Development →](#getting-started)

</td>
<td width="50%">
  <a href="docs/img/1-main.png"><img src="docs/img/1-main.png" alt="Habit list with weekly streaks and quota progress" width="100%" /></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### A history worth looking at

Open a habit for its streak, record, this month's percentage, a six-month heatmap, and a calendar to mark any day — not just today.

[How offline sync works →](docs/adr/0003-offline-sync.md)

</td>
<td width="50%">
  <a href="deploy/casaos/screenshot-2.png"><img src="deploy/casaos/screenshot-2.png" alt="Habit detail with streak, record, monthly percentage, six-month heatmap and a day picker" width="100%" /></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Your data, in one file

Export a user's habits and checks as JSON, import them back, or take the SQLite file itself. No account, no cloud, no lock-in.

[Data →](docs/self-hosting.md#data-sqlite) · [Docker →](docs/self-hosting.md)

</td>
<td width="50%">
  <a href="deploy/casaos/screenshot-3.png"><img src="deploy/casaos/screenshot-3.png" alt="Settings with per-user import and export, data deletion and version info" width="100%" /></a>
</td>
</tr>
</table>

**Also in the box:**

- **Offline-first**: keep marking habits without a connection; pending changes sync when the server is back. [How it works →](docs/adr/0003-offline-sync.md)
- **Multi-user**: separate profiles with optional Gravatar avatars; each backup covers one user.
- **Installable PWA**: add it to your phone's home screen and it behaves like an app.
- **Quotas**: a habit can be weekly (`4/3`, `1/1`) instead of a plain checkbox.
- **Docker & CasaOS**: one image, one mounted directory, deployed on port `3000`.
- **Small footprint**: Hono + React + SQLite, no external services.
- **Small API**: sixteen routes, all documented [in docs/api.md](docs/api.md).

---

## Requirements

**Node 26** for development and tests; the Docker image ships with it. `mise`
is only needed to build images or cut releases. Stack and decisions:
[`docs/adr/0001-stack.md`](docs/adr/0001-stack.md).

## Getting started

```sh
npm install
npm run dev
```

Client at <http://localhost:5173>, API at <http://localhost:3001> (the client
proxies `/api`).

The database is SQLite at `DATABASE_PATH` (default `./data/habits.db`).
Migrations live in `drizzle/` and run automatically on startup. To change the
schema, edit `server/db/schema.ts` and run `npm run db:generate`.

## Build

```sh
npm run build
npm start        # serves dist + API on :3000
```

## Test and lint

```sh
npm test               # server, shared and client tests
npm run lint           # oxlint
npm run format         # oxfmt (writes)
npm run format:check
```

## Docs

- [API](docs/api.md): every route.
- [Self-hosting](docs/self-hosting.md): Docker, CasaOS, data and backups.
- [Release](docs/release.md): versioning and `mise run release`.
- [Architecture decisions](docs/adr/).
- [Glossary](GLOSSARY.md).

---

<p align="center">
  <sub>Habits is open source under the <a href="LICENSE">MIT License</a>. Built for one person and everyone at home.</sub>
</p>
