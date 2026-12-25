import { createHash } from "node:crypto";
import { serveStatic } from "@hono/node-server/serve-static";
import { zValidator } from "@hono/zod-validator";
import { and, asc, eq, isNull } from "drizzle-orm";
import { bodyLimit } from "hono/body-limit";
import { compress } from "hono/compress";
import { logger } from "hono/logger";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "./db/index.ts";
import { checks, habits, users } from "./db/schema.ts";
import { dayInTZ, addDays, mondayOf, weekDays } from "../shared/date.ts";
import { backupSchema, type Backup } from "../shared/backup.ts";
import { computeBestStreak, computeStreak } from "../shared/streak.ts";

export const app = new Hono();

export const TZ = process.env.TZ ?? "UTC";

const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD format");
const userParam = z.object({ userId: z.coerce.number().int().positive() });
const idParam = userParam.extend({ id: z.coerce.number().int().positive() });
const habitCheckParam = idParam.extend({ day: daySchema });

const emailField = z
  .string()
  .trim()
  .max(254)
  .nullable()
  .refine((value) => value === null || value === "" || z.email().safeParse(value).success, {
    message: "invalid email",
  })
  .transform((value) => (value ? value : null));

const createUser = z.object({
  name: z.string().trim().min(1).max(80),
  email: emailField.optional(),
});

const patchUser = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    email: emailField.optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: "empty body" });

const createHabit = z.object({
  id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  name: z.string().trim().min(1).max(80),
  quota: z.number().int().min(1).max(7).default(7),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .nullish(),
});

const patchHabit = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    quota: z.number().int().min(1).max(7).optional(),
    color: z
      .string()
      .regex(/^#[0-9a-f]{6}$/i)
      .nullish(),
    archived: z.boolean().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: "empty body" });

const avatarUrl = (email: string | null) =>
  email
    ? `https://gravatar.com/avatar/${createHash("md5").update(email.trim().toLowerCase()).digest("hex")}?d=404&s=200`
    : null;

const publicUser = <T extends { email: string | null }>(user: T) => ({
  ...user,
  avatarUrl: avatarUrl(user.email),
});

const userExists = (userId: number) =>
  db.select({ id: users.id }).from(users).where(eq(users.id, userId)).get();

const findHabit = (userId: number, id: number) =>
  db
    .select({ id: habits.id })
    .from(habits)
    .where(and(eq(habits.id, id), eq(habits.userId, userId)))
    .get();

const checkDaysByHabit = (userId: number) => {
  const days = new Map<number, string[]>();
  const rows = db
    .select({ habitId: checks.habitId, day: checks.day })
    .from(checks)
    .innerJoin(habits, eq(checks.habitId, habits.id))
    .where(eq(habits.userId, userId))
    .all();
  for (const chk of rows) {
    const list = days.get(chk.habitId);
    if (list) list.push(chk.day);
    else days.set(chk.habitId, [chk.day]);
  }
  return days;
};

const USER_NOT_FOUND = { error: "user not found" };

// Static JS/CSS ships uncompressed otherwise: ~1 MB of assets, ~275 KB gzipped.
app.use(compress());
app.use("/api/*", logger());

app.get("/api/health", (c) => c.json({ ok: true }));

app.get("/api/users", (c) =>
  c.json(db.select().from(users).orderBy(asc(users.id)).all().map(publicUser)),
);

app.post("/api/users", zValidator("json", createUser), (c) => {
  const body = c.req.valid("json");
  const row = db
    .insert(users)
    .values({ name: body.name, email: body.email ?? null })
    .returning()
    .get();
  return c.json(publicUser(row), 201);
});

app.patch(
  "/api/users/:userId",
  zValidator("param", userParam),
  zValidator("json", patchUser),
  (c) => {
    const { userId } = c.req.valid("param");
    const body = c.req.valid("json");

    const set: Partial<typeof users.$inferInsert> = {};
    if (body.name !== undefined) set.name = body.name;
    if (body.email !== undefined) set.email = body.email;

    const row = db.update(users).set(set).where(eq(users.id, userId)).returning().get();
    if (!row) return c.json(USER_NOT_FOUND, 404);
    return c.json(publicUser(row));
  },
);

app.delete("/api/users/:userId", zValidator("param", userParam), (c) => {
  const { userId } = c.req.valid("param");
  const row = db.delete(users).where(eq(users.id, userId)).returning({ id: users.id }).get();
  if (!row) return c.json(USER_NOT_FOUND, 404);
  return c.json({ ok: true });
});

app.get("/api/users/:userId/habits", zValidator("param", userParam), (c) => {
  const { userId } = c.req.valid("param");
  if (!userExists(userId)) return c.json(USER_NOT_FOUND, 404);

  const today = dayInTZ(TZ);
  const weekStart = mondayOf(today);
  const weekEnd = addDays(weekStart, 6);

  const rows = db
    .select()
    .from(habits)
    .where(and(eq(habits.userId, userId), isNull(habits.archivedAt)))
    .orderBy(asc(habits.id))
    .all();

  const days = checkDaysByHabit(userId);

  return c.json({
    today,
    weekStart,
    days: weekDays(today),
    habits: rows.map((habit) => {
      const all = days.get(habit.id) ?? [];
      return {
        ...habit,
        checkedDays: all.filter((day) => day >= weekStart && day <= weekEnd),
        streak: computeStreak(all, habit.quota, today),
      };
    }),
  });
});

app.post(
  "/api/users/:userId/habits",
  zValidator("param", userParam),
  zValidator("json", createHabit),
  (c) => {
    const { userId } = c.req.valid("param");
    if (!userExists(userId)) return c.json(USER_NOT_FOUND, 404);
    const body = c.req.valid("json");

    // A client-created habit keeps the id it was given offline, so replaying the
    // same create is harmless and returns the row already stored.
    if (body.id !== undefined) {
      const existing = db.select().from(habits).where(eq(habits.id, body.id)).get();
      if (existing) {
        if (existing.userId !== userId) return c.json({ error: "id en uso" }, 409);
        return c.json(existing);
      }
    }

    const row = db
      .insert(habits)
      .values({ ...body, userId })
      .returning()
      .get();
    return c.json(row, 201);
  },
);

app.get("/api/users/:userId/state", zValidator("param", userParam), (c) => {
  const { userId } = c.req.valid("param");
  if (!userExists(userId)) return c.json(USER_NOT_FOUND, 404);

  const rows = db
    .select()
    .from(habits)
    .where(eq(habits.userId, userId))
    .orderBy(asc(habits.id))
    .all();

  const days = checkDaysByHabit(userId);

  return c.json({
    habits: rows.map((habit) => ({
      ...habit,
      checkedDays: [...(days.get(habit.id) ?? [])].sort(),
    })),
  });
});

app.get("/api/users/:userId/habits/:id", zValidator("param", idParam), (c) => {
  const { userId, id } = c.req.valid("param");
  if (!userExists(userId)) return c.json(USER_NOT_FOUND, 404);
  const habit = db
    .select()
    .from(habits)
    .where(and(eq(habits.id, id), eq(habits.userId, userId)))
    .get();
  if (!habit) return c.json({ error: "no encontrado" }, 404);

  const today = dayInTZ(TZ);
  const checkedDays = db
    .select({ day: checks.day })
    .from(checks)
    .where(eq(checks.habitId, id))
    .all()
    .map((chk) => chk.day);

  return c.json({
    ...habit,
    today,
    createdDay: dayInTZ(TZ, habit.createdAt),
    checkedDays,
    streak: computeStreak(checkedDays, habit.quota, today),
    bestStreak: computeBestStreak(checkedDays, habit.quota, today),
  });
});

app.patch(
  "/api/users/:userId/habits/:id",
  zValidator("param", idParam),
  zValidator("json", patchHabit),
  (c) => {
    const { userId, id } = c.req.valid("param");
    if (!userExists(userId)) return c.json(USER_NOT_FOUND, 404);
    const body = c.req.valid("json");

    const set: Partial<typeof habits.$inferInsert> = {};
    if (body.name !== undefined) set.name = body.name;
    if (body.quota !== undefined) set.quota = body.quota;
    if (body.color !== undefined) set.color = body.color;
    if (body.archived !== undefined) set.archivedAt = body.archived ? new Date() : null;

    const row = db
      .update(habits)
      .set(set)
      .where(and(eq(habits.id, id), eq(habits.userId, userId)))
      .returning()
      .get();
    if (!row) return c.json({ error: "no encontrado" }, 404);
    return c.json(row);
  },
);

app.delete("/api/users/:userId/habits/:id", zValidator("param", idParam), (c) => {
  const { userId, id } = c.req.valid("param");
  if (!userExists(userId)) return c.json(USER_NOT_FOUND, 404);
  const row = db
    .delete(habits)
    .where(and(eq(habits.id, id), eq(habits.userId, userId)))
    .returning({ id: habits.id })
    .get();
  if (!row) return c.json({ error: "no encontrado" }, 404);
  return c.json({ ok: true });
});

app.put("/api/users/:userId/habits/:id/checks/:day", zValidator("param", habitCheckParam), (c) => {
  const { userId, id, day } = c.req.valid("param");
  if (!findHabit(userId, id)) return c.json({ error: "no encontrado" }, 404);
  db.insert(checks).values({ habitId: id, day }).onConflictDoNothing().run();
  return c.json({ ok: true }, 201);
});

app.delete(
  "/api/users/:userId/habits/:id/checks/:day",
  zValidator("param", habitCheckParam),
  (c) => {
    const { userId, id, day } = c.req.valid("param");
    if (!findHabit(userId, id)) return c.json({ error: "no encontrado" }, 404);
    db.delete(checks)
      .where(and(eq(checks.habitId, id), eq(checks.day, day)))
      .run();
    return c.json({ ok: true });
  },
);

const slug = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "usuario";

app.get("/api/users/:userId/export", zValidator("param", userParam), (c) => {
  const { userId } = c.req.valid("param");
  const user = db.select().from(users).where(eq(users.id, userId)).get();
  if (!user) return c.json(USER_NOT_FOUND, 404);

  const rows = db
    .select()
    .from(habits)
    .where(eq(habits.userId, userId))
    .orderBy(asc(habits.id))
    .all();

  const days = checkDaysByHabit(userId);

  const payload: Backup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    habits: rows.map((habit) => ({
      name: habit.name,
      quota: habit.quota,
      color: habit.color,
      createdAt: habit.createdAt.toISOString(),
      archivedAt: habit.archivedAt?.toISOString() ?? null,
      checks: days.get(habit.id) ?? [],
    })),
  };

  c.header(
    "content-disposition",
    `attachment; filename="habitos-${slug(user.name)}-${dayInTZ(TZ)}.json"`,
  );
  return c.json(payload);
});

app.post(
  "/api/users/:userId/import",
  zValidator("param", userParam),
  bodyLimit({
    maxSize: 5 * 1024 * 1024,
    onError: (c) => c.json({ error: "archivo demasiado grande" }, 413),
  }),
  zValidator("json", backupSchema),
  (c) => {
    const { userId } = c.req.valid("param");
    if (!userExists(userId)) return c.json(USER_NOT_FOUND, 404);
    const body = c.req.valid("json");

    const result = db.transaction((tx) => {
      let checkCount = 0;
      for (const habit of body.habits) {
        const row = tx
          .insert(habits)
          .values({
            userId,
            name: habit.name,
            quota: habit.quota,
            color: habit.color,
            createdAt: new Date(habit.createdAt),
            archivedAt: habit.archivedAt ? new Date(habit.archivedAt) : null,
          })
          .returning({ id: habits.id })
          .get();

        const rows = [...new Set(habit.checks)].map((day) => ({ habitId: row.id, day }));
        if (rows.length > 0) {
          tx.insert(checks).values(rows).onConflictDoNothing().run();
        }
        checkCount += rows.length;
      }
      return { habits: body.habits.length, checks: checkCount };
    });

    return c.json(result, 201);
  },
);

app.all("/api/*", (c) => c.json({ error: "no encontrado" }, 404));

const NO_CACHE_PATHS = new Set([
  "/sw.js",
  "/sw-extra.js",
  "/registerSW.js",
  "/manifest.webmanifest",
]);

app.use("*", async (c, next) => {
  await next();
  const contentType = c.res.headers.get("content-type") ?? "";
  const pathname = new URL(c.req.url).pathname;
  if (
    contentType.includes("text/html") ||
    NO_CACHE_PATHS.has(pathname) ||
    pathname.startsWith("/sw-")
  ) {
    c.header("cache-control", "no-cache");
  }
});

app.use("*", serveStatic({ root: "./dist" }));
app.get("*", serveStatic({ path: "./dist/index.html" }));
