const noon = (day: string) => new Date(`${day}T12:00:00Z`);

/** Monday-first short labels, e.g. Lun Mar Mié Jue Vie Sáb Dom / Mon Tue Wed. */
export function weekdayLabels(locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, i) =>
    format
      .format(new Date(Date.UTC(2024, 0, 1 + i)))
      .replace(/\.$/, "")
      .replace(/^./, (letter) => letter.toUpperCase()),
  );
}

/** Monday-first full names, e.g. lunes, martes. */
export function weekdayNames(locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, i) => format.format(new Date(Date.UTC(2024, 0, 1 + i))));
}

export function monthLabels(locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  return Array.from({ length: 12 }, (_, i) =>
    format.format(new Date(Date.UTC(2024, i, 15))).replace(/\.$/, ""),
  );
}

export function formatWeekdayDay(locale: string, day: string): string {
  return noon(day).toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

export function formatDayMonth(locale: string, day: string): string {
  return noon(day).toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

export function formatMonth(locale: string, month: string): string {
  return noon(`${month}-01`).toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateTime(locale: string, iso: string): string {
  return new Date(iso).toLocaleString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
