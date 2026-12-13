# Stack: React + Vite + Hono + SQLite on a Docker container

> Offline support was added later; see [0003](0003-offline-sync.md). The
> "no offline queue" decision below is superseded.

Personal single-user habit tracker: responsive web, heavily animated check-in,
and a statistics dashboard. Data looks the same on desktop and mobile. It is
hosted locally on casaOS from a Docker image.

## Decision

A single TypeScript app, a single process in one container:

- **React** (SPA with **Vite** and React Router). No SSR or RSC.
- **Hono** on Node: serves the API and the static frontend build.
- **`motion`** (formerly framer-motion) for the check-in and UI animations.
- **Tailwind CSS 4** (via `@tailwindcss/vite`) + **shadcn/ui** for the UI and
  the dashboard chrome.
- **Recharts** for the statistics charts.
- **Zod** with `@hono/zod-validator` to validate the API boundaries.
- **SQLite** as a file on a volume, with **Drizzle 0.45** on
  **`better-sqlite3`**.
- **Installable PWA** with `vite-plugin-pwa`, no offline queue.
- **One user**: argon2id from an environment variable + a signed HttpOnly
  session cookie, validated in Hono middleware.
- **One Docker container** with the SQLite file mounted on a casaOS volume.

## Why

- Animation is the central requirement, and `motion` is native to React and the
  best in its class; on Svelte it is used via attachments, newer and rougher.
- React is stable and its ecosystem/examples/generated code is the most
  abundant, which is what the author prioritizes to maintain the app.
- A SPA with a minimal API avoids the complexity of RSC, server actions and
  Next caching, without losing anything for a single user.
- A SQLite file and a container are the simplest thing that covers the case.
  `node:sqlite` is not in stable Drizzle 0.45 (it arrives in 1.0 RC), so
  `better-sqlite3` is used, mature and with the same synchronous model.

## Discarded alternatives

- **SvelteKit 3**: its advantage (smaller bundle) is marginal on a LAN, and Kit
  3 shipped in Oct 2026 with breaking changes for tutorials and generated code
  (`$lib` → `#lib`, `$app/stores` removed, service worker rewritten).
- **Next.js**: RSC, server actions and a caching layer are too much for a
  single user.
- **Prisma**: more weight and an extra layer for a small schema.
- **Postgres**: the data volume does not warrant it.
- **Managed hosting (Fly.io, Railway)**: it was decided to start locally on
  casaOS.
- **`lucia` / `better-auth`**: lucia is deprecated; better-auth is overkill
  for a fixed single user.
- **Zustand / global client store**: the real state lives on the server; for
  the optimistic toggle React 19 (`useOptimistic`) is enough. It is left out:
  if a real need for global state appears, it is re-evaluated with whatever
  option is current at the time.
- **Push / offline**: out of scope in v1.

## Consequences

- **HTTPS required to install the PWA**: over plain HTTP on the LAN the
  service worker does not register (localhost is the exception). This is solved
  with casaOS's proxy/TLS or with Tailscale.
- **No batteries**: the ~4 API routes and the session middleware that came with
  the framework in SvelteKit must be written by hand.
- **CSRF**: since it uses a cookie, the API accepts only JSON and the cookie is
  `SameSite=Lax`; mutations are not served from third-party HTML forms.
- **Backups out of scope** by explicit decision.
- **Multi-arch**: the image is built for the host architecture (arm64 on
  casaOS). `better-sqlite3` 13 includes N-API prebuilds for `linux-arm64` and
  `linux-x64`, so no toolchain is needed: it installs with
  `npm ci --ignore-scripts` and uses the binary from `prebuilds/`.
- **Versions to pin**: `motion` 15 (just released), Drizzle 0.45 (1.0 in RC).
