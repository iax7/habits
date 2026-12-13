import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const dir = mkdtempSync(join(tmpdir(), "habits-test-"));
process.env.DATABASE_PATH = join(dir, "test.db");

const { app } = await import("./app.ts");

after(() => rmSync(dir, { recursive: true, force: true }));

async function call(path: string, init?: RequestInit) {
  const res = await app.request(path, init);
  return { status: res.status, body: await res.json() };
}

function post(path: string, body: unknown) {
  return call(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("scopes each user's habits and cascades user deletion", async () => {
  const ana = await post("/api/users", { name: "Ana", email: "Ana@Example.com" });
  assert.equal(ana.status, 201);
  assert.match(ana.body.avatarUrl, /^https:\/\/gravatar\.com\/avatar\/[0-9a-f]{32}\?/);

  const beto = await post("/api/users", { name: "Beto", email: "" });
  assert.equal(beto.status, 201);
  assert.equal(beto.body.avatarUrl, null);

  const h1 = await post(`/api/users/${ana.body.id}/habits`, {
    name: "Leer",
    quota: 3,
    color: "#22c55e",
  });
  const h2 = await post(`/api/users/${beto.body.id}/habits`, {
    name: "Correr",
    quota: 7,
    color: "#3b82f6",
  });
  assert.equal(h1.status, 201);
  assert.equal(h2.status, 201);

  const mark = (userId: number, habitId: number, day: string) =>
    app.request(`/api/users/${userId}/habits/${habitId}/checks/${day}`, { method: "PUT" });
  assert.equal((await mark(ana.body.id, h1.body.id, "2026-12-01")).status, 201);

  const anaList = await call(`/api/users/${ana.body.id}/habits`);
  assert.deepEqual(
    anaList.body.habits.map((habit: { id: number }) => habit.id),
    [h1.body.id],
  );

  const cleared = await call(`/api/users/${ana.body.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: null }),
  });
  assert.equal(cleared.body.email, null);
  assert.equal(cleared.body.avatarUrl, null);

  assert.equal((await app.request(`/api/users/${beto.body.id}/habits/${h1.body.id}`)).status, 404);
  assert.equal((await mark(beto.body.id, h1.body.id, "2026-12-02")).status, 404);

  const deleted = await call(`/api/users/${ana.body.id}`, { method: "DELETE" });
  assert.equal(deleted.status, 200);

  const betoList = await call(`/api/users/${beto.body.id}/habits`);
  assert.deepEqual(
    betoList.body.habits.map((habit: { id: number }) => habit.id),
    [h2.body.id],
  );
});

test("archives, unarchives and deletes a habit", async () => {
  const user = await post("/api/users", { name: "Dani" });
  const base = `/api/users/${user.body.id}/habits`;
  const habit = await post(base, { name: "Nadar", quota: 2 });
  const patch = (body: unknown) =>
    call(`${base}/${habit.body.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  assert.equal((await patch({ archived: true })).body.archivedAt !== null, true);
  assert.deepEqual((await call(base)).body.habits, []);
  assert.equal((await patch({ archived: false })).body.archivedAt, null);
  assert.equal((await call(base)).body.habits.length, 1);

  await app.request(`${base}/${habit.body.id}/checks/2026-12-01`, { method: "PUT" });
  assert.equal((await call(`${base}/${habit.body.id}`, { method: "DELETE" })).status, 200);
  assert.equal((await call(`${base}/${habit.body.id}`)).status, 404);
  assert.deepEqual((await call(base)).body.habits, []);
});

test("rejects an invalid email", async () => {
  const res = await post("/api/users", { name: "Ceci", email: "no-es-correo" });
  assert.equal(res.status, 400);
});

test("keeps a client id, replays the create and returns the whole state", async () => {
  const user = await post("/api/users", { name: "Eli" });
  const base = `/api/users/${user.body.id}/habits`;
  const id = 1799999999999001;

  const first = await post(base, { id, name: "Caminar", quota: 4, color: "#22c55e" });
  assert.equal(first.status, 201);
  assert.equal(first.body.id, id);

  const replay = await post(base, { id, name: "Caminar", quota: 4, color: "#22c55e" });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.id, id);

  await app.request(`${base}/${id}/checks/2026-12-01`, { method: "PUT" });
  const state = await call(`/api/users/${user.body.id}/state`);
  assert.equal(state.body.habits.length, 1);
  assert.equal(state.body.habits[0].id, id);
  assert.deepEqual(state.body.habits[0].checkedDays, ["2026-12-01"]);
});
