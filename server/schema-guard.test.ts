import assert from "node:assert/strict";
import { test } from "node:test";
import Database from "better-sqlite3";
import { schemaMatches } from "./db/schema-guard.ts";

test("detects the expected schema", () => {
  const sqlite = new Database(":memory:");

  assert.equal(schemaMatches(sqlite), false);

  sqlite.exec(`
    CREATE TABLE users (
      id integer PRIMARY KEY,
      name text NOT NULL,
      email text,
      created_at integer NOT NULL
    );
    CREATE TABLE habits (
      id integer PRIMARY KEY,
      user_id integer NOT NULL,
      name text NOT NULL,
      quota integer NOT NULL,
      color text,
      created_at integer NOT NULL,
      archived_at integer
    );
    CREATE TABLE checks (
      habit_id integer NOT NULL,
      day text NOT NULL,
      created_at integer NOT NULL
    );
  `);
  assert.equal(schemaMatches(sqlite), true);

  sqlite.exec("DROP TABLE checks");
  assert.equal(schemaMatches(sqlite), false);

  sqlite.close();
});
