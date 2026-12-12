import { serveStatic } from "@hono/node-server/serve-static";
import { zValidator } from "@hono/zod-validator";
import { and, asc, eq, isNull } from "drizzle-orm";
import { bodyLimit } from "hono/body-limit";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "./db";
import { checks, habits } from "./db/schema";
import { dayInTZ, addDays, mondayOf, weekDays } from "../shared/date.ts";
import { backupSchema, type Backup } from "../shared/backup.ts";
import { computeBestStreak, computeStreak } from "./streak.ts";

export const app = new Hono();

const TZ = process.env.TZ ?? "America/Merida";

const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "formato YYYY-MM-DD");
const idParam = z.object({ id: z.coerce.number().int().positive() });
const habitCheckParam = z.object({
  id: z.coerce.number().int().positive(),
  day: daySchema,
});

const createHabit = z.object({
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
  .refine((body) => Object.keys(body).length > 0, { message: "body vacío" });

const findHabit = (id: number) =>
  db.select({ id: habits.id }).from(habits).where(eq(habits.id, id)).get();

app.get("/api/health", (c) => c.json({ ok: true }));

app.get("/api/habits", (c) => {
  const today = dayInTZ(TZ);
  const weekStart = mondayOf(today);
  const weekEnd = addDays(weekStart, 6);

  const rows = db
    .select()
    .from(habits)
    .where(isNull(habits.archivedAt))
    .orderBy(asc(habits.id))
    .all();

  const days = new Map<number, string[]>();
  for (const chk of db.select({ habitId: checks.habitId, day: checks.day }).from(checks).all()) {
    const list = days.get(chk.habitId);
    if (list) list.push(chk.day);
    else days.set(chk.habitId, [chk.day]);
  }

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

app.post("/api/habits", zValidator("json", createHabit), (c) => {
  const body = c.req.valid("json");
  const row = db.insert(habits).values(body).returning().get();
  return c.json(row, 201);
});

app.get("/api/habits/:id", zValidator("param", idParam), (c) => {
  const { id } = c.req.valid("param");
  const habit = db.select().from(habits).where(eq(habits.id, id)).get();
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

app.patch("/api/habits/:id", zValidator("param", idParam), zValidator("json", patchHabit), (c) => {
  const { id } = c.req.valid("param");
  const body = c.req.valid("json");

  const set: Partial<typeof habits.$inferInsert> = {};
  if (body.name !== undefined) set.name = body.name;
  if (body.quota !== undefined) set.quota = body.quota;
  if (body.color !== undefined) set.color = body.color;
  if (body.archived !== undefined) set.archivedAt = body.archived ? new Date() : null;

  const row = db.update(habits).set(set).where(eq(habits.id, id)).returning().get();
  if (!row) return c.json({ error: "no encontrado" }, 404);
  return c.json(row);
});

app.put("/api/habits/:id/checks/:day", zValidator("param", habitCheckParam), (c) => {
  const { id, day } = c.req.valid("param");
  if (!findHabit(id)) return c.json({ error: "no encontrado" }, 404);
  db.insert(checks).values({ habitId: id, day }).onConflictDoNothing().run();
  return c.json({ ok: true }, 201);
});

app.delete("/api/habits/:id/checks/:day", zValidator("param", habitCheckParam), (c) => {
  const { id, day } = c.req.valid("param");
  db.delete(checks)
    .where(and(eq(checks.habitId, id), eq(checks.day, day)))
    .run();
  return c.json({ ok: true });
});

app.get("/api/export", (c) => {
  const rows = db.select().from(habits).orderBy(asc(habits.id)).all();

  const days = new Map<number, string[]>();
  for (const chk of db
    .select({ habitId: checks.habitId, day: checks.day })
    .from(checks)
    .orderBy(asc(checks.day))
    .all()) {
    const list = days.get(chk.habitId);
    if (list) list.push(chk.day);
    else days.set(chk.habitId, [chk.day]);
  }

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

  c.header("content-disposition", `attachment; filename="habitos-${dayInTZ(TZ)}.json"`);
  return c.json(payload);
});

app.post(
  "/api/import",
  bodyLimit({
    maxSize: 5 * 1024 * 1024,
    onError: (c) => c.json({ error: "archivo demasiado grande" }, 413),
  }),
  zValidator("json", backupSchema),
  (c) => {
    const body = c.req.valid("json");

    const result = db.transaction((tx) => {
      let checkCount = 0;
      for (const habit of body.habits) {
        const row = tx
          .insert(habits)
          .values({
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

app.use("*", serveStatic({ root: "./dist" }));
app.get("*", serveStatic({ path: "./dist/index.html" }));
