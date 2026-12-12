import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema.ts";
import { schemaMatches } from "./schema-guard.ts";

const path = process.env.DATABASE_PATH ?? "./data/habits.db";
mkdirSync(dirname(path), { recursive: true });

function open() {
  const sqlite = new Database(path);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return sqlite;
}

function create() {
  const sqlite = open();
  try {
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder: "./drizzle" });
    if (!schemaMatches(sqlite)) throw new Error("el esquema no coincide con el esperado");
    return db;
  } catch (error) {
    sqlite.close();
    throw error;
  }
}

function backup(): string {
  const destination = `${path}.backup-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const source = new Database(path);
  let vacuumed = false;
  try {
    source.prepare("VACUUM INTO ?").run(destination);
    vacuumed = true;
  } catch {
    // A corrupt file can still be copied for safekeeping.
  }
  source.close();
  if (!vacuumed) copyFileSync(path, destination);
  return destination;
}

function init() {
  try {
    return create();
  } catch (error) {
    const saved = backup();
    for (const suffix of ["", "-wal", "-shm"]) rmSync(`${path}${suffix}`, { force: true });
    const message = error instanceof Error ? error.message : String(error);
    console.error(
      `habits: no se pudo migrar la base (${message}). ` +
        `Backup en ${saved}; se crea una base nueva y vacía.`,
    );
    return create();
  }
}

export const db = init();
