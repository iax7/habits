import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, mondayOf, weekDays } from "../shared/date.ts";
import { computeBestStreak, computeStreak } from "../shared/streak.ts";

const TODAY = "2026-12-10"; // Thursday
const MON = "2026-12-07";
const PREV = "2026-11-30";
const PREV2 = "2026-11-23";

test("date helpers", () => {
  assert.equal(mondayOf(TODAY), MON);
  assert.equal(mondayOf("2026-12-13"), MON); // Sunday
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

test("no checks means no streak", () => {
  assert.equal(computeStreak([], 3, TODAY), 0);
});

test("completed current week counts", () => {
  assert.equal(computeStreak([`${MON}`, "2026-12-08", "2026-12-09"], 3, TODAY), 1);
});

test("pending current week does not break the streak", () => {
  const previousWeek = [PREV, "2026-12-01", "2026-12-02"];
  assert.equal(computeStreak([...previousWeek, MON], 3, TODAY), 1);
});

test("consecutive weeks add up", () => {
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

test("a gap breaks the streak", () => {
  const checks = [
    MON,
    "2026-12-08",
    PREV,
    "2026-12-01",
    "2026-12-02",
    // week of the 23rd with nothing
    PREV2,
    "2026-11-24",
    "2026-11-25",
  ];
  assert.equal(computeStreak(checks, 3, TODAY), 2);
});

test("an incomplete past week breaks the streak", () => {
  const checks = [MON, "2026-12-08", "2026-12-09", PREV, "2026-12-01", PREV2];
  assert.equal(computeStreak(checks, 3, TODAY), 1);
});

test("quota 7 equals a full week", () => {
  const full = weekDays(PREV);
  assert.equal(computeStreak([...full, MON], 7, TODAY), 1);
});

test("two weeks of 7 with today Sunday", () => {
  const sunday = "2026-12-13";
  const checks = [...weekDays(PREV), ...weekDays(MON)];
  assert.equal(computeStreak(checks, 7, sunday), 2);
});

test("extra days do not add weeks", () => {
  assert.equal(
    computeStreak([MON, "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"], 3, TODAY),
    1,
  );
});

test("record: no checks is 0", () => {
  assert.equal(computeBestStreak([], 3, TODAY), 0);
});

test("record: takes the best past streak even if the current one is broken", () => {
  const checks = [
    // 2-week streak
    ...weekDays(PREV2).slice(0, 3),
    ...weekDays(PREV).slice(0, 3),
    // week of the 7th with no checks
    MON,
  ];
  assert.equal(computeBestStreak(checks, 3, TODAY), 2);
});

test("record: a completed current week counts", () => {
  assert.equal(computeBestStreak([MON, "2026-12-08", "2026-12-09"], 3, TODAY), 1);
});

test("record: a pending current week neither breaks nor adds", () => {
  const checks = [...weekDays(PREV).slice(0, 3), MON];
  assert.equal(computeBestStreak(checks, 3, TODAY), 1);
});

test("record: two separate streaks returns the larger", () => {
  const checks = [
    ...weekDays(PREV2).slice(0, 3),
    ...weekDays(PREV).slice(0, 3),
    // week of the 7th with no checks
    ...weekDays(addDays(MON, 7)).slice(0, 3),
  ];
  assert.equal(computeBestStreak(checks, 3, addDays(TODAY, 7)), 2);
});
