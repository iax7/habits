# Stack: React + Vite + Hono + SQLite sobre un contenedor Docker

Habit tracker personal de un solo usuario: web responsive, check-in muy animado
y dashboard de estadísticas. Los datos se ven igual en desktop y celular. Se
hostea localmente en casaOS a partir de una imagen Docker.

## Decisión

Una sola app TypeScript, un solo proceso en un contenedor:

- **React** (SPA con **Vite** y React Router). Sin SSR ni RSC.
- **Hono** sobre Node: sirve la API y el build estático del frontend.
- **`motion`** (ex framer-motion) para las animaciones del check-in y la UI.
- **Tailwind CSS 4** (vía `@tailwindcss/vite`) + **shadcn/ui** para la UI y el
  chrome del dashboard.
- **Recharts** para las gráficas de estadísticas.
- **Zod** con `@hono/zod-validator` para validar los bordes de la API.
- **SQLite** por archivo en un volumen, con **Drizzle 0.45** sobre
  **`better-sqlite3`**.
- **PWA instalable** con `vite-plugin-pwa`, sin cola offline.
- **Un usuario**: argon2id en variable de entorno + cookie de sesión HttpOnly
  firmada, validada en middleware de Hono.
- **Un contenedor Docker** con el archivo SQLite montado en un volumen de casaOS.

## Por qué

- La animación es el requisito central, y `motion` es nativa de React y la mejor
  de su clase; en Svelte se usa vía attachments, más nuevo y más áspero.
- React es estable y el ecosistema/ejemplos/código generado es el más abundante,
  que es lo que prioriza el autor para mantener la app.
- Una SPA con una API mínima evita la complejidad de RSC, server actions y caché
  de Next, sin perder nada para un usuario solo.
- Un archivo SQLite y un contenedor son lo más simple que cubre el caso.
  `node:sqlite` no está en Drizzle 0.45 estable (llega en la 1.0 RC), así que se
  usa `better-sqlite3`, maduro y con el mismo modelo síncrono.

## Alternativas descartadas

- **SvelteKit 3**: su ventaja (menos bundle) es marginal en LAN, y Kit 3 salió en
  oct 2026 con cambios que rompen tutoriales y código generado (`$lib` → `#lib`,
  `$app/stores` eliminado, service worker reescrito).
- **Next.js**: RSC, server actions y capa de caché de más para un usuario solo.
- **Prisma**: más peso y una capa de más para un esquema chico.
- **Postgres**: no lo amerita el volumen de datos.
- **Hosting gestionado (Fly.io, Railway)**: se decide empezar en casaOS local.
- **`lucia` / `better-auth`**: lucia está deprecado; better-auth es overkill
  para un usuario fijo.
- **Zustand / store global de cliente**: el estado real vive en el servidor;
  para el toggle optimista alcanza con React 19 (`useOptimistic`). Se deja
  afuera: si aparece una necesidad real de estado global, se reevalúa con la
  opción vigente del momento.
- **Push / offline**: fuera de scope en v1.

## Consecuencias

- **HTTPS obligatorio para instalar la PWA**: sobre HTTP plano en la LAN el
  service worker no se registra (localhost es la excepción). Se resuelve con el
  proxy/TLS de casaOS o con Tailscale.
- **Sin batteries**: hay que escribir a mano las ~4 rutas de API y el middleware
  de sesión que en SvelteKit venían con el framework.
- **CSRF**: al usar cookie, la API acepta solo JSON y la cookie va `SameSite=Lax`;
  las mutaciones no se sirven desde formularios HTML de terceros.
- **Backups fuera de scope** por decisión explícita.
- **Multi-arch**: la imagen se construye para la arquitectura del host (arm64 en
  casaOS). `better-sqlite3` 13 incluye prebuilds N-API para `linux-arm64` y
  `linux-x64`, así que no hace falta toolchain: se instala con
  `npm ci --ignore-scripts` y usa el binario de `prebuilds/`.
- **Versiones a pinnear**: `motion` 15 (recién salido), Drizzle 0.45 (1.0 en RC).
