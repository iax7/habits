import { addDays, mondayOf } from "../shared/date.ts";

function bucketByWeek(checkDays: string[]) {
  const byWeek = new Map<string, number>();
  let earliest = mondayOf(checkDays[0]);
  for (const day of checkDays) {
    const week = mondayOf(day);
    byWeek.set(week, (byWeek.get(week) ?? 0) + 1);
    if (week < earliest) earliest = week;
  }
  return { byWeek, earliest };
}

/**
 * Consecutive completed weeks, counted backwards from the week of `today`.
 * The week in progress does not break the streak until it ends; if it already
 * met the quota, it counts.
 */
export function computeStreak(checkDays: string[], quota: number, today: string): number {
  if (checkDays.length === 0) return 0;

  const { byWeek, earliest } = bucketByWeek(checkDays);
  const current = mondayOf(today);
  let week = current;
  let streak = 0;

  while (week >= earliest) {
    const count = byWeek.get(week) ?? 0;
    if (count >= quota) {
      streak++;
    } else if (week !== current) {
      break;
    }
    week = addDays(week, -7);
  }

  return streak;
}

/** Record: the maximum number of consecutive completed weeks in the whole history. */
export function computeBestStreak(checkDays: string[], quota: number, today: string): number {
  if (checkDays.length === 0) return 0;

  const { byWeek, earliest } = bucketByWeek(checkDays);
  const current = mondayOf(today);
  let best = 0;
  let run = 0;

  for (let week = earliest; week <= current; week = addDays(week, 7)) {
    if ((byWeek.get(week) ?? 0) >= quota) {
      run++;
      best = Math.max(best, run);
    } else if (week !== current) {
      run = 0;
    }
  }

  return best;
}
