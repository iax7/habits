import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, mondayOf, weekDays } from "./date.ts";
import { computeStreak } from "./streak.ts";

const TODAY = "2026-12-10"; // jueves
const MON = "2026-12-07";
const PREV = "2026-11-30";
const PREV2 = "2026-11-23";

test("date helpers", () => {
  assert.equal(mondayOf(TODAY), MON);
  assert.equal(mondayOf("2026-12-13"), MON); // domingo
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.deepEqual(weekDays(TODAY), [
    "2026-12-07",
    "2026-12-08",
    "2026-12-09",
    "2026-12-10",
    "2026-12-11",
    "2026-12-12",
    "2026-12-13",
  ]);
});

test("sin checks no hay racha", () => {
  assert.equal(computeStreak([], 3, TODAY), 0);
});

test("semana actual cumplida cuenta", () => {
  assert.equal(computeStreak([`${MON}`, "2026-12-08", "2026-12-09"], 3, TODAY), 1);
});

test("semana actual pendiente no corta", () => {
  const previousWeek = [PREV, "2026-12-01", "2026-12-02"];
  assert.equal(computeStreak([...previousWeek, MON], 3, TODAY), 1);
});

test("semanas consecutivas se suman", () => {
  const checks = [
    MON,
    "2026-12-08",
    PREV,
    "2026-12-01",
    "2026-12-02",
    PREV2,
    "2026-11-24",
    "2026-11-25",
  ];
  assert.equal(computeStreak(checks, 3, TODAY), 2);
});

test("un hueco corta la racha", () => {
  const checks = [
    MON,
    "2026-12-08",
    PREV,
    "2026-12-01",
    "2026-12-02",
    // semana del 23 sin nada
    PREV2,
    "2026-11-24",
    "2026-11-25",
  ];
  assert.equal(computeStreak(checks, 3, TODAY), 2);
});

test("una semana pasada incompleta corta", () => {
  const checks = [MON, "2026-12-08", "2026-12-09", PREV, "2026-12-01", PREV2];
  assert.equal(computeStreak(checks, 3, TODAY), 1);
});

test("cuota 7 equivale a semana completa", () => {
  const full = weekDays(PREV);
  assert.equal(computeStreak([...full, MON], 7, TODAY), 1);
});

test("dos semanas de 7 con hoy domingo", () => {
  const sunday = "2026-12-13";
  const checks = [...weekDays(PREV), ...weekDays(MON)];
  assert.equal(computeStreak(checks, 7, sunday), 2);
});

test("días extra no suman semanas", () => {
  assert.equal(
    computeStreak([MON, "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"], 3, TODAY),
    1,
  );
});
