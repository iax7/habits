import { serve } from "@hono/node-server";
import { app, TZ } from "./app.ts";
import { dayInTZ } from "../shared/date.ts";

const port = Number(process.env.PORT ?? 3000);
const databasePath = process.env.DATABASE_PATH ?? "./data/habits.db";

console.log(`habits: database ${databasePath}`);
console.log(`habits: timezone ${TZ}`);
console.log(`habits: today ${dayInTZ(TZ)}`);

const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(`habits: listening on http://localhost:${info.port}`);
});

// Node as PID 1 ignores SIGTERM without a handler: without this, stop takes 10s.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
