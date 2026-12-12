import assert from "node:assert/strict";
import { test } from "node:test";
import { backupSchema } from "../shared/backup.ts";

const file = {
  version: 1,
  exportedAt: "2026-12-11T10:00:00.000Z",
  habits: [
    {
      name: "Leer",
      quota: 3,
      color: "#22c55e",
      createdAt: "2026-01-01T00:00:00.000Z",
      archivedAt: null,
      checks: ["2026-12-01", "2026-12-02"],
    },
  ],
};

test("accepts a valid backup", () => {
  assert.equal(backupSchema.safeParse(file).success, true);
});

test("rejects an unknown version", () => {
  assert.equal(backupSchema.safeParse({ ...file, version: 2 }).success, false);
});

test("rejects out-of-range quota and null color is allowed", () => {
  const habit = { ...file.habits[0], quota: 8, color: null };
  assert.equal(backupSchema.safeParse({ ...file, habits: [habit] }).success, false);
  assert.equal(backupSchema.safeParse({ ...file, habits: [{ ...habit, quota: 7 }] }).success, true);
});

test("rejects malformed or impossible days", () => {
  for (const day of ["2026-13-01", "2026-02-31", "12-01-2026"]) {
    const habit = { ...file.habits[0], checks: [day] };
    assert.equal(backupSchema.safeParse({ ...file, habits: [habit] }).success, false, day);
  }
});

test("rejects an invalid timestamp", () => {
  assert.equal(backupSchema.safeParse({ ...file, exportedAt: "ayer" }).success, false);
});
