const requiredColumns: Record<string, string[]> = {
  users: ["id", "name", "email", "created_at"],
  habits: ["id", "user_id", "name", "quota", "color", "created_at", "archived_at"],
  checks: ["habit_id", "day", "created_at"],
};

type Queryable = {
  prepare: (sql: string) => { all: () => unknown[] };
};

export function schemaMatches(sqlite: Queryable): boolean {
  for (const [table, columns] of Object.entries(requiredColumns)) {
    const info = sqlite.prepare(`pragma table_info(${table})`).all() as { name: string }[];
    const names = new Set(info.map((column) => column.name));
    if (!columns.every((column) => names.has(column))) return false;
  }
  return true;
}
