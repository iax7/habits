import { addDays, mondayOf } from "./date.ts";

/**
 * Semanas consecutivas cumplidas, hacia atrás desde la semana de `today`.
 * La semana en curso no corta la racha hasta que termina; si ya cumplió la
 * cuota, cuenta.
 */
export function computeStreak(checkDays: string[], quota: number, today: string): number {
  if (checkDays.length === 0) return 0;

  const byWeek = new Map<string, number>();
  let earliest = mondayOf(checkDays[0]);
  for (const day of checkDays) {
    const week = mondayOf(day);
    byWeek.set(week, (byWeek.get(week) ?? 0) + 1);
    if (week < earliest) earliest = week;
  }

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
