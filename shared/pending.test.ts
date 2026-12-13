import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyPending,
  countPending,
  createHabit,
  editHabit,
  emptyPending,
  reconcilePending,
  removeHabit,
  setCheck,
  viewState,
  type HabitRecord,
} from "./pending.ts";

const base: HabitRecord[] = [
  {
    id: 10,
    name: "Leer",
    quota: 2,
    color: "#22c55e",
    createdAt: "2026-01-01T00:00:00.000Z",
    archivedAt: null,
    checkedDays: ["2026-12-07"],
  },
];

const created: HabitRecord = {
  id: 20,
  name: "Correr",
  quota: 3,
  color: null,
  createdAt: "2026-12-08T00:00:00.000Z",
  archivedAt: null,
  checkedDays: [],
};

test("keeps only the final state of a day", () => {
  let pending = emptyPending();
  pending = setCheck(pending, 10, "2026-12-08", true);
  pending = setCheck(pending, 10, "2026-12-08", false);

  assert.equal(countPending(pending), 1);
  assert.deepEqual(applyPending(base, pending)[0].checkedDays, ["2026-12-07"]);
});

test("a habit created and deleted offline leaves nothing", () => {
  let pending = emptyPending();
  pending = createHabit(pending, created);
  pending = setCheck(pending, 20, "2026-12-08", true);
  pending = removeHabit(pending, 20, { onServer: false, creating: false });

  assert.equal(countPending(pending), 0);
  assert.deepEqual(
    applyPending(base, pending).map((habit) => habit.id),
    [10],
  );
});

test("edits a habit created offline in place", () => {
  let pending = emptyPending();
  pending = createHabit(pending, created);
  pending = editHabit(pending, 20, { name: "Caminar" });

  assert.equal(Object.keys(pending.creates).length, 1);
  assert.equal(Object.keys(pending.edits).length, 0);
  assert.equal(applyPending(base, pending).find((habit) => habit.id === 20)?.name, "Caminar");
});

test("deleting a server habit drops its pending checks", () => {
  let pending = setCheck(emptyPending(), 10, "2026-12-08", true);
  pending = removeHabit(pending, 10, { onServer: true, creating: false });

  assert.deepEqual(pending.checks, {});
  assert.deepEqual(pending.deletes, { 10: true });
  assert.deepEqual(applyPending(base, pending), []);
});

test("reconcile drops what the server already has", () => {
  let pending = setCheck(emptyPending(), 10, "2026-12-08", true);
  pending = setCheck(pending, 10, "2026-12-09", true);
  const server = [{ ...base[0], checkedDays: ["2026-12-07", "2026-12-08"] }];

  assert.deepEqual(reconcilePending(server, pending).checks, { "10:2026-12-09": true });
});

test("computes the week and streak from the local copy", () => {
  const pending = setCheck(emptyPending(), 10, "2026-12-08", true);
  const habit = viewState(base, pending, "2026-12-09").habits[0];

  assert.deepEqual(habit.checkedDays, ["2026-12-07", "2026-12-08"]);
  assert.equal(habit.streak, 1);
});
