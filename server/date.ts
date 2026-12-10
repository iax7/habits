const DAY_MS = 86_400_000;

export function todayInTZ(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function toUTC(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(day: string, n: number): string {
  return new Date(toUTC(day) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Lunes de la semana que contiene `day`. */
export function mondayOf(day: string): string {
  const dow = new Date(toUTC(day)).getUTCDay(); // 0 = domingo
  return addDays(day, -((dow + 6) % 7));
}

export function weekDays(day: string): string[] {
  const monday = mondayOf(day);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}
