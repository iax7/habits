import { addDays, localDay, mondayOf, weekDays } from "./date.ts";
import { computeBestStreak, computeStreak } from "./streak.ts";

/** One habit as the server stores it: every check, not just the current week. */
export type HabitRecord = {
  id: number;
  name: string;
  quota: number;
  color: string | null;
  createdAt: string;
  archivedAt: string | null;
  checkedDays: string[];
};

/** Fields a habit can be edited without going online. */
export type HabitEdit = {
  name?: string;
  quota?: number;
  color?: string | null;
  archived?: boolean;
};

/**
 * The local changes not yet confirmed by the server, as a desired state:
 * one entry per habit and day, one merged patch per habit, one full record
 * per habit created offline. Intermediate toggles are not kept.
 */
export type Pending = {
  creates: Record<number, HabitRecord>;
  edits: Record<number, HabitEdit>;
  deletes: Record<number, true>;
  checks: Record<string, boolean>;
};

export type HabitView = Omit<HabitRecord, "checkedDays"> & {
  checkedDays: string[];
  streak: number;
};

export type DetailView = HabitRecord & {
  today: string;
  createdDay: string;
  streak: number;
  bestStreak: number;
};

// The detail view only cares whether a habit is archived; the exact time is not shown.
const ARCHIVED_AT = "1970-01-01T00:00:00.000Z";
const sep = (id: number, day: string) => `${id}:${day}`;

export const emptyPending = (): Pending => ({ creates: {}, edits: {}, deletes: {}, checks: {} });

export function setCheck(pending: Pending, id: number, day: string, on: boolean): Pending {
  return { ...pending, checks: { ...pending.checks, [sep(id, day)]: on } };
}

export function editHabit(pending: Pending, id: number, patch: HabitEdit): Pending {
  const created = pending.creates[id];
  if (created) {
    const next = { ...created };
    if (patch.name !== undefined) next.name = patch.name;
    if (patch.quota !== undefined) next.quota = patch.quota;
    if (patch.color !== undefined) next.color = patch.color;
    if (patch.archived !== undefined) {
      next.archivedAt = patch.archived ? (created.archivedAt ?? ARCHIVED_AT) : null;
    }
    return { ...pending, creates: { ...pending.creates, [id]: next } };
  }
  return { ...pending, edits: { ...pending.edits, [id]: { ...pending.edits[id], ...patch } } };
}

export function createHabit(pending: Pending, habit: HabitRecord): Pending {
  return {
    ...pending,
    creates: { ...pending.creates, [habit.id]: { ...habit, checkedDays: [] } },
  };
}

/**
 * Deletes a habit locally. A habit that only existed offline disappears without a
 * server call; one the server knows (or whose create is in flight) leaves a
 * delete behind.
 */
export function removeHabit(
  pending: Pending,
  id: number,
  { onServer, creating }: { onServer: boolean; creating: boolean },
): Pending {
  const checks = { ...pending.checks };
  for (const key of Object.keys(checks)) {
    if (key.startsWith(`${id}:`)) delete checks[key];
  }
  const edits = { ...pending.edits };
  delete edits[id];
  const creates = { ...pending.creates };
  delete creates[id];
  const deletes = { ...pending.deletes };
  if (onServer || creating) deletes[id] = true;
  return { ...pending, creates, edits, deletes, checks };
}

/** The server's habits with the pending desired state applied. */
export function applyPending(habits: HabitRecord[], pending: Pending): HabitRecord[] {
  const map = new Map(
    habits.map((habit) => [habit.id, { ...habit, checkedDays: [...habit.checkedDays] }]),
  );

  for (const record of Object.values(pending.creates)) {
    if (!map.has(record.id)) map.set(record.id, { ...record, checkedDays: [] });
  }

  for (const [id, patch] of Object.entries(pending.edits)) {
    const habit = map.get(Number(id));
    if (!habit) continue;
    if (patch.name !== undefined) habit.name = patch.name;
    if (patch.quota !== undefined) habit.quota = patch.quota;
    if (patch.color !== undefined) habit.color = patch.color;
    if (patch.archived !== undefined) {
      habit.archivedAt = patch.archived ? (habit.archivedAt ?? ARCHIVED_AT) : null;
    }
  }

  for (const id of Object.keys(pending.deletes)) map.delete(Number(id));

  for (const [key, on] of Object.entries(pending.checks)) {
    const at = key.indexOf(":");
    const habit = map.get(Number(key.slice(0, at)));
    if (!habit) continue;
    const days = new Set(habit.checkedDays);
    if (on) days.add(key.slice(at + 1));
    else days.delete(key.slice(at + 1));
    habit.checkedDays = [...days].sort();
  }

  return [...map.values()].sort((a, b) => a.id - b.id);
}

/** The list the app renders: current week plus the streak, on top of the local copy. */
export function viewState(habits: HabitRecord[], pending: Pending, today: string) {
  const weekStart = mondayOf(today);
  const weekEnd = addDays(weekStart, 6);
  const days = weekDays(today);
  return {
    today,
    weekStart,
    days,
    habits: applyPending(habits, pending).map((habit) => ({
      ...habit,
      checkedDays: habit.checkedDays.filter((day) => day >= weekStart && day <= weekEnd),
      streak: computeStreak(habit.checkedDays, habit.quota, today),
    })) satisfies HabitView[],
  };
}

export function detailView(
  habits: HabitRecord[],
  pending: Pending,
  id: number,
  today: string,
): DetailView | null {
  const habit = applyPending(habits, pending).find((item) => item.id === id);
  if (!habit) return null;
  return {
    ...habit,
    today,
    createdDay: localDay(new Date(habit.createdAt)),
    streak: computeStreak(habit.checkedDays, habit.quota, today),
    bestStreak: computeBestStreak(habit.checkedDays, habit.quota, today),
  };
}

/**
 * Drops from the pending state everything the server already has after a pull:
 * completed checks, edit fields that match, creates the server now knows and
 * deletes it no longer knows. What remains is still owed to the server.
 */
export function reconcilePending(habits: HabitRecord[], pending: Pending): Pending {
  const server = new Map(habits.map((habit) => [habit.id, habit]));
  const creates = { ...pending.creates };
  const edits: Record<number, HabitEdit> = { ...pending.edits };
  const deletes = { ...pending.deletes };
  const checks = { ...pending.checks };

  for (const [key, record] of Object.entries(creates)) {
    const id = Number(key);
    const habit = server.get(id);
    if (!habit) continue;
    delete creates[id];
    const patch: HabitEdit = {};
    if (habit.name !== record.name) patch.name = record.name;
    if (habit.quota !== record.quota) patch.quota = record.quota;
    if (habit.color !== record.color) patch.color = record.color;
    if ((habit.archivedAt !== null) !== (record.archivedAt !== null)) {
      patch.archived = record.archivedAt !== null;
    }
    if (Object.keys(patch).length) edits[id] = { ...edits[id], ...patch };
  }

  for (const [key, patch] of Object.entries(edits)) {
    const id = Number(key);
    const habit = server.get(id);
    if (!habit) continue;
    if (patch.name !== undefined && patch.name === habit.name) delete patch.name;
    if (patch.quota !== undefined && patch.quota === habit.quota) delete patch.quota;
    if (patch.color !== undefined && patch.color === habit.color) delete patch.color;
    if (patch.archived !== undefined && patch.archived === (habit.archivedAt !== null)) {
      delete patch.archived;
    }
    if (Object.keys(patch).length === 0) delete edits[id];
  }

  for (const key of Object.keys(checks)) {
    const at = key.indexOf(":");
    const habit = server.get(Number(key.slice(0, at)));
    if (habit && habit.checkedDays.includes(key.slice(at + 1)) === checks[key]) delete checks[key];
  }

  for (const key of Object.keys(deletes)) {
    if (!server.has(Number(key))) delete deletes[Number(key)];
  }

  return { creates, edits, deletes, checks };
}

/** How many changes are still owed to the server. */
export function countPending(pending: Pending): number {
  return (
    Object.keys(pending.creates).length +
    Object.keys(pending.edits).length +
    Object.keys(pending.deletes).length +
    Object.keys(pending.checks).length
  );
}
